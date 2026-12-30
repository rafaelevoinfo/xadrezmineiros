/**
 * Gera torneios suíços de teste no banco LOCAL, jogando todas as rodadas pelos serviços reais.
 *
 *   npx tsx --env-file=.env scripts/gerar-torneios-teste.ts [--qtde 50] [--semente 2026] [--paralelo 10] [--parte 1/5]
 *
 * Cenários: SEM_MUDANCA, ENTRADAS, SAIDAS e AMBOS (mudanças nas rodadas 1 a 6 de 7).
 * `--parte i/n` divide os torneios entre n processos simultâneos (a espera do MySQL domina).
 * No fim confere cada torneio a partir das partidas gravadas.
 */
import { parseArgs } from 'node:util';
import { prisma } from '@/lib/db';
import {
  criarTorneio,
  finalizarTorneio,
  gerarProximaRodada,
  incluirJogadorAtrasado,
  iniciarTorneio,
  inscreverJogador,
  lancarResultado,
  liberarCheckin,
  retirarJogador,
} from '@/lib/torneio/servico';

const RODADAS = 7;
const CENARIOS = ['SEM_MUDANCA', 'ENTRADAS', 'SAIDAS', 'AMBOS'] as const;
type Cenario = (typeof CENARIOS)[number];
const { values } = parseArgs({
  options: {
    qtde: { type: 'string', default: '50' },
    semente: { type: 'string', default: '2026' },
    paralelo: { type: 'string', default: '10' },
    parte: { type: 'string', default: '1/1' },
  },
});

/** Gerador pseudoaleatório (mulberry32): a mesma semente repete os mesmos sorteios. */
function sorteador(semente: number) {
  let a = semente;
  const num = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(num() * (max - min + 1));
  const embaralhar = <T>(lista: T[]) => {
    const r = [...lista];
    for (let i = r.length - 1; i > 0; i--) {
      const j = int(0, i);
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  };
  return { num, int, embaralhar };
}

async function jogar(n: number, cenario: Cenario, iniciais: number, jogadores: string[]) {
  const s = sorteador(Number(values.semente) * 1000 + n);
  const fila = s.embaralhar(jogadores);
  const { id } = await criarTorneio({
    nome: `Teste ${String(n).padStart(2, '0')} - ${cenario} - ${iniciais} jogadores`,
    descricao: 'Torneio gerado automaticamente para teste.',
    local: 'Teste local',
    tipo: 'SUICO',
    qtdeRodadas: RODADAS,
    ritmo: '10+0',
    dataInicio: new Date(),
    inscricoesAbertas: true,
    classificacaoPublica: true,
  });
  await liberarCheckin(id); // inscrito pelo admin com check-in liberado já entra presente
  for (const j of fila.splice(0, iniciais)) await inscreverJogador(id, j, { porAdmin: true });
  await iniciarTorneio(id);

  // Rodadas (1 a 6) em que há mudança: ao menos uma por tipo previsto no cenário.
  const mudancas = () =>
    new Map(
      s
        .embaralhar([1, 2, 3, 4, 5, 6])
        .slice(0, s.int(1, 4))
        .map((r) => [r, s.int(1, 2)]),
    );
  const entradas = cenario === 'ENTRADAS' || cenario === 'AMBOS' ? mudancas() : new Map();
  const saidas = cenario === 'SAIDAS' || cenario === 'AMBOS' ? mudancas() : new Map();
  const entrou: { id: string; rodada: number }[] = [];
  const saiu: { id: string; rodada: number }[] = [];
  let erro: string | null = null;

  for (let r = 1; r <= RODADAS; r++) {
    // Metade das saídas acontece antes dos resultados (gera W.O.), metade depois.
    const antes = s.num() < 0.5;
    const retirar = async () => {
      for (let i = 0; i < (saidas.get(r) ?? 0); i++) {
        const ativos = await prisma.torneioJogador.findMany({
          where: { torneioId: id, ativo: true },
          orderBy: { inscritoEm: 'asc' },
          select: { id: true },
        });
        const alvo = ativos[s.int(0, ativos.length - 1)].id;
        await retirarJogador(id, alvo);
        saiu.push({ id: alvo, rodada: r });
      }
    };
    if (antes) await retirar();
    const pendentes = await prisma.partida.findMany({
      where: { rodada: { torneioId: id, numero: r }, resultado: null },
      include: { brancas: true, negras: true },
    });
    for (const p of pendentes) {
      const dif = p.negras!.ratingInscricao - p.brancas.ratingInscricao;
      const esperado = 1 / (1 + 10 ** (dif / 400));
      const x = s.num();
      const empate = 0.15;
      const res = x < empate ? '1/2-1/2' : s.num() < esperado ? ('1-0' as const) : ('0-1' as const);
      await lancarResultado(p.id, res, { wo: res !== '1/2-1/2' && s.num() < 0.03 });
    }
    if (!antes) await retirar();
    for (let i = 0; i < (entradas.get(r) ?? 0); i++) {
      const jogadorId = fila.shift()!;
      await incluirJogadorAtrasado(id, jogadorId);
      const tj = await prisma.torneioJogador.findUniqueOrThrow({
        where: { torneioId_jogadorId: { torneioId: id, jogadorId } },
      });
      entrou.push({ id: tj.id, rodada: r });
    }
    if (r === RODADAS) break;
    try {
      await gerarProximaRodada(id, r);
    } catch (e) {
      erro = `rodada ${r + 1}: ${(e as { codigo?: string }).codigo ?? 'INESPERADO'} ${(e as Error).message}`;
      break;
    }
  }
  await finalizarTorneio(id);
  return { n, id, cenario, iniciais, entrou, saiu, erro, ...(await conferir(id, entrou, saiu)) };
}

/** Recalcula tudo a partir das partidas gravadas, sem usar o motor. */
async function conferir(
  id: string,
  entrou: { id: string; rodada: number }[],
  saiu: { id: string; rodada: number }[],
) {
  const t = await prisma.torneio.findUniqueOrThrow({
    where: { id },
    include: {
      inscritos: true,
      rodadas: { include: { partidas: true }, orderBy: { numero: 'asc' } },
    },
  });
  const problemas: string[] = [];
  const pontos = new Map(t.inscritos.map((i) => [i.id, 0]));
  const byes = new Map<string, number>();
  const pares = new Set<string>();
  const entrada = new Map(entrou.map((e) => [e.id, e.rodada]));
  const saida = new Map(saiu.map((e) => [e.id, e.rodada]));
  const somar = (j: string, v: number) => pontos.set(j, pontos.get(j)! + v);
  for (const r of t.rodadas) {
    const vistos = new Set<string>();
    for (const p of r.partidas) {
      for (const j of [p.brancasId, p.negrasId]) {
        if (!j) continue;
        if (vistos.has(j)) problemas.push(`r${r.numero}: jogador em duas partidas`);
        vistos.add(j);
        if (r.numero <= (entrada.get(j) ?? 0)) problemas.push(`r${r.numero}: atrasado jogou antes`);
        if (r.numero > (saida.get(j) ?? 99)) problemas.push(`r${r.numero}: retirado emparceirado`);
      }
      if (!p.negrasId) {
        byes.set(p.brancasId, (byes.get(p.brancasId) ?? 0) + 1);
        somar(p.brancasId, 0.5);
        continue;
      }
      const par = [p.brancasId, p.negrasId].sort().join();
      if (pares.has(par)) problemas.push(`r${r.numero}: adversário repetido`);
      pares.add(par);
      if (!p.resultado) problemas.push(`r${r.numero}: partida sem resultado`);
      if (p.resultado === '1-0') somar(p.brancasId, 1);
      if (p.resultado === '0-1') somar(p.negrasId, 1);
      if (p.resultado === '1/2-1/2') [p.brancasId, p.negrasId].forEach((j) => somar(j, 0.5));
    }
    const devem = t.inscritos.filter(
      (i) => r.numero > (entrada.get(i.id) ?? 0) && r.numero <= (saida.get(i.id) ?? 99),
    );
    const faltam = devem.filter((i) => !vistos.has(i.id)).length;
    if (faltam) problemas.push(`r${r.numero}: ${faltam} ativo(s) sem partida nem bye`);
    const folgas = r.partidas.filter((p) => !p.negrasId).length;
    if (folgas !== devem.length % 2) problemas.push(`r${r.numero}: ${folgas} byes`);
  }
  for (const i of t.inscritos) {
    if (i.pontos !== pontos.get(i.id)) {
      problemas.push(`pontos gravados ${i.pontos}, recalculados ${pontos.get(i.id)}`);
    }
  }
  const ordenados = [...t.inscritos].sort((a, b) => a.ordem - b.ordem);
  if (ordenados.some((x, i) => i > 0 && x.pontos > ordenados[i - 1].pontos)) {
    problemas.push('classificação fora de ordem');
  }
  return {
    status: t.status,
    rodadas: t.rodadas.length,
    byesRepetidos: [...byes.values()].filter((v) => v > 1).length,
    problemas,
  };
}

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? '').hostname;
  if (!['localhost', '127.0.0.1'].includes(host)) throw new Error('Só roda em banco local.');
  const s = sorteador(Number(values.semente));
  const sj = sorteador(1); // separado: o plano não depende de os jogadores já existirem
  const nomes = 'Ana Bruno Carla Diego Elisa Fabio Gabi Hugo Iris Joao Karen Lucas'.split(' ');
  const sobrenomes = 'Alves Barros Costa Dias Esteves Freitas Gomes Horta Lima Melo'.split(' ');
  if ((await prisma.jogador.count({ where: { nome: { startsWith: 'Teste ' } } })) === 0) {
    await prisma.jogador.createMany({
      data: nomes.flatMap((a) =>
        sobrenomes.map((b) => ({
          nome: `Teste ${a} ${b}`,
          sexo: sj.num() < 0.5 ? ('M' as const) : ('F' as const),
          rating: sj.int(1000, 2300),
          dataNascimento: new Date(Date.UTC(sj.int(1960, 2016), sj.int(0, 11), sj.int(1, 28))),
        })),
      ),
    });
  }
  const jogadores = (
    await prisma.jogador.findMany({
      where: { nome: { startsWith: 'Teste ' } },
      orderBy: { nome: 'asc' },
      select: { id: true },
    })
  ).map((j) => j.id);
  const qtde = Number(values.qtde);
  const cenarios = s.embaralhar(Array.from({ length: qtde }, (_, i) => CENARIOS[i % 4]));
  const [parte, partes] = values.parte.split('/').map(Number);
  const planos = cenarios
    .map((c, i) => ({ n: i + 1, c, iniciais: s.int(10, 50) }))
    .filter((p) => p.n % partes === parte % partes);
  const total = planos.length;
  const resultados: unknown[] = [];
  await Promise.all(
    Array.from({ length: Number(values.paralelo) }, async () => {
      for (let p = planos.shift(); p; p = planos.shift()) {
        try {
          resultados.push(await jogar(p.n, p.c, p.iniciais, jogadores));
        } catch (e) {
          resultados.push({ ...p, falha: String((e as Error).stack) });
        }
        console.error(`${resultados.length}/${total}`);
      }
    }),
  );
  console.log(JSON.stringify(resultados));
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
