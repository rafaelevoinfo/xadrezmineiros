import { describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/db';
import {
  atualizarTorneio,
  criarTorneio,
  excluirTorneio,
  inscreverJogador,
  iniciarTorneio as iniciarTorneioReal,
  liberarCheckin,
  marcarCheckin,
  type DadosTorneio,
} from '@/lib/torneio/servico';
import { confirmarTodos, inscricaoDe } from '../suporte/checkin';

/** Inicia como antes do check-in: todos os inscritos presentes (ver `confirmarTodos`). */
async function iniciarTorneio(id: string): ReturnType<typeof iniciarTorneioReal> {
  await confirmarTodos(id);
  return iniciarTorneioReal(id);
}

let contador = 0;

async function novoJogador(
  nome: string,
  extra: { sexo?: 'M' | 'F' | null; rating?: number | null } = {},
) {
  return prisma.jogador.create({
    data: {
      nome,
      sexo: 'sexo' in extra ? extra.sexo : 'M',
      rating: extra.rating ?? null,
      dataNascimento: new Date('2000-01-01'),
    },
  });
}

async function novoTorneio(extra: Partial<DadosTorneio> = {}) {
  return criarTorneio({
    nome: 'Torneio',
    descricao: null,
    tipo: 'SUICO',
    qtdeRodadas: 2,
    ritmo: '10+0',
    local: 'Clube XV',
    dataInicio: new Date('2026-12-20T20:00:00Z'),
    inscricoesAbertas: true,
    ...extra,
  });
}

async function inscrever(torneioId: string, n: number) {
  for (let i = 0; i < n; i++) {
    const j = await novoJogador(`Jogador ${++contador}`, { rating: 1000 + i * 10 });
    await inscreverJogador(torneioId, j.id, { porAdmin: true });
  }
}

async function codigoDe(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return (e as { codigo?: string }).codigo;
  }
  return undefined;
}

describe('cadastro e inscrições', () => {
  it('criarTorneio rejeita pontos corridos com 3 turnos', async () => {
    const codigo = await codigoDe(novoTorneio({ tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 3 }));
    expect(codigo).toBe('DADOS_INVALIDOS');
    expect(await prisma.torneio.count()).toBe(0);
  });

  it('inscrição própria exige inscricoesAbertas', async () => {
    const { id } = await novoTorneio({ inscricoesAbertas: false });
    const j = await novoJogador('Ana');
    expect(await codigoDe(inscreverJogador(id, j.id, { porAdmin: false }))).toBe(
      'INSCRICOES_FECHADAS',
    );
    await inscreverJogador(id, j.id, { porAdmin: true });
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(1);
  });

  it('inscrição própria exige perfil completo', async () => {
    const { id } = await novoTorneio();
    const j = await novoJogador('Ana', { sexo: null });
    expect(await codigoDe(inscreverJogador(id, j.id, { porAdmin: false }))).toBe(
      'PERFIL_INCOMPLETO',
    );
  });

  it('inscrição própria exige aceitar o regulamento; o admin não precisa', async () => {
    const { id } = await novoTorneio({ regulamento: '# Regras' });
    const [ana, bia, caio] = await Promise.all(['Ana', 'Bia', 'Caio'].map((n) => novoJogador(n)));
    expect(await codigoDe(inscreverJogador(id, ana.id, { porAdmin: false }))).toBe(
      'REGULAMENTO_NAO_ACEITO',
    );
    await inscreverJogador(id, ana.id, { porAdmin: false, aceitouRegulamento: true });
    await inscreverJogador(id, bia.id, { porAdmin: true });
    // Sem regulamento, o aceite não é exigido.
    const outro = await novoTorneio();
    await inscreverJogador(outro.id, caio.id, { porAdmin: false });
    expect(await prisma.torneioJogador.count()).toBe(3);
  });

  it('inscrição duplicada lança JA_INSCRITO', async () => {
    const { id } = await novoTorneio();
    const j = await novoJogador('Ana');
    await inscreverJogador(id, j.id, { porAdmin: false });
    expect(await codigoDe(inscreverJogador(id, j.id, { porAdmin: false }))).toBe('JA_INSCRITO');
  });

  it('ratingInscricao copia rating ou 0', async () => {
    const { id } = await novoTorneio();
    const a = await novoJogador('Ana', { rating: 1800 });
    const b = await novoJogador('Beto', { rating: null });
    await inscreverJogador(id, a.id, { porAdmin: true });
    await inscreverJogador(id, b.id, { porAdmin: true });
    const ta = await prisma.torneioJogador.findFirstOrThrow({ where: { jogadorId: a.id } });
    const tb = await prisma.torneioJogador.findFirstOrThrow({ where: { jogadorId: b.id } });
    expect(ta.ratingInscricao).toBe(1800);
    expect(tb.ratingInscricao).toBe(0);
  });

  it('inscrição em torneio iniciado lança TORNEIO_INICIADO', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 4);
    await iniciarTorneio(id);
    const j = await novoJogador('Tarde');
    expect(await codigoDe(inscreverJogador(id, j.id, { porAdmin: true }))).toBe('TORNEIO_INICIADO');
  });
});

describe('iniciarTorneio', () => {
  it('inicia suíço de 2 rodadas com 4 inscritos', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 4);
    await iniciarTorneio(id);
    const t = await prisma.torneio.findUniqueOrThrow({ where: { id } });
    expect(t.status).toBe('EM_ANDAMENTO');
    expect(t.rodadaAtual).toBe(1);
    expect(t.inscricoesAbertas).toBe(false);
    expect(t.estadoPareamento).not.toBeNull();
    const rodadas = await prisma.rodada.findMany({ where: { torneioId: id } });
    expect(rodadas).toHaveLength(1);
    expect(await prisma.partida.count({ where: { rodadaId: rodadas[0].id } })).toBe(2);
    const inscritos = await prisma.torneioJogador.findMany({
      where: { torneioId: id },
      orderBy: { ordem: 'asc' },
    });
    expect(inscritos.map((i) => i.ordem)).toEqual([1, 2, 3, 4]);
    expect(inscritos.every((i) => i.ativo && i.desempates !== null)).toBe(true);
  });

  it('duas partidas simultâneas: só uma inicia, a outra lança TORNEIO_INICIADO', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 4);
    const r = await Promise.allSettled([iniciarTorneio(id), iniciarTorneio(id)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const rejeitada = r.find((x) => x.status === 'rejected') as PromiseRejectedResult;
    expect((rejeitada.reason as { codigo?: string }).codigo).toBe('TORNEIO_INICIADO');
    expect(await prisma.rodada.count({ where: { torneioId: id } })).toBe(1);
  });

  it('exige 2 inscritos ativos', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 1);
    expect(await codigoDe(iniciarTorneio(id))).toBe('POUCOS_JOGADORES');
  });

  it('recusa suíço com rodadas ≥ jogadores', async () => {
    const { id } = await novoTorneio({ qtdeRodadas: 4 });
    await inscrever(id, 4);
    expect(await codigoDe(iniciarTorneio(id))).toBe('RODADAS_DEMAIS');
  });

  it('recusa suíço com rodadas > ativos − 2 e aceita 2 rodadas com 4 inscritos', async () => {
    const a = await novoTorneio({ qtdeRodadas: 3 });
    await inscrever(a.id, 4);
    expect(await codigoDe(iniciarTorneio(a.id))).toBe('RODADAS_DEMAIS');
    const b = await novoTorneio({ qtdeRodadas: 2 });
    await inscrever(b.id, 4);
    await iniciarTorneio(b.id);
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id: b.id } })).status).toBe(
      'EM_ANDAMENTO',
    );
  });

  it('com 5 inscritos a rodada 1 tem partida bye com negrasId null e resultado bye', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 5);
    await iniciarTorneio(id);
    const partidas = await prisma.partida.findMany({ where: { rodada: { torneioId: id } } });
    expect(partidas).toHaveLength(3);
    const bye = partidas.filter((p) => p.negrasId === null);
    expect(bye).toHaveLength(1);
    expect(bye[0].resultado).toBe('bye');
  });

  it('inicia pontos corridos sem restrição de rodadas', async () => {
    const { id } = await novoTorneio({ tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 });
    await inscrever(id, 3);
    await iniciarTorneio(id);
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).rodadaAtual).toBe(1);
  });
});

describe('edição e exclusão', () => {
  it('edição após início', async () => {
    const { id } = await novoTorneio();
    await inscrever(id, 4);
    await iniciarTorneio(id);
    await atualizarTorneio(id, { nome: 'Novo nome' });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).nome).toBe('Novo nome');
    expect(await codigoDe(atualizarTorneio(id, { qtdeRodadas: 3 }))).toBe('TORNEIO_INICIADO');
  });

  it('classificação pública: começa desligada e pode ser ligada e desligada durante o torneio', async () => {
    const { id } = await novoTorneio();
    const publica = async () =>
      (await prisma.torneio.findUniqueOrThrow({ where: { id } })).classificacaoPublica;
    expect(await publica()).toBe(false);
    await inscrever(id, 4);
    await iniciarTorneio(id);
    await atualizarTorneio(id, { classificacaoPublica: true });
    expect(await publica()).toBe(true);
    await atualizarTorneio(id, { classificacaoPublica: false });
    expect(await publica()).toBe(false);
    const { id: outro } = await novoTorneio({ classificacaoPublica: true });
    expect(
      (await prisma.torneio.findUniqueOrThrow({ where: { id: outro } })).classificacaoPublica,
    ).toBe(true);
  });

  it('edição antes do início valida o conjunto', async () => {
    const { id } = await novoTorneio();
    await atualizarTorneio(id, { qtdeRodadas: 5 });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).qtdeRodadas).toBe(5);
    expect(await codigoDe(atualizarTorneio(id, { tipo: 'PONTOS_CORRIDOS' }))).toBe(
      'DADOS_INVALIDOS',
    );
  });

  it('excluir torneio iniciado lança TORNEIO_INICIADO; excluir CRIADO apaga inscrições', async () => {
    const iniciado = await novoTorneio();
    await inscrever(iniciado.id, 4);
    await iniciarTorneio(iniciado.id);
    expect(await codigoDe(excluirTorneio(iniciado.id))).toBe('TORNEIO_INICIADO');

    const criado = await novoTorneio();
    await inscrever(criado.id, 2);
    await excluirTorneio(criado.id);
    expect(await prisma.torneio.count({ where: { id: criado.id } })).toBe(0);
    expect(await prisma.torneioJogador.count({ where: { torneioId: criado.id } })).toBe(0);
  });
});

describe('limite de vagas (trava otimista)', () => {
  const versao = async (id: string) =>
    (await prisma.torneio.findUniqueOrThrow({ where: { id } })).versao;

  it('recusa a inscrição além do limite, inclusive pelo admin', async () => {
    const { id } = await novoTorneio({ limiteVagas: 2 });
    const [a, b, c] = await Promise.all(['A', 'B', 'C'].map((n) => novoJogador(n)));
    await inscreverJogador(id, a.id, { porAdmin: false });
    await inscreverJogador(id, b.id, { porAdmin: true });
    expect(await codigoDe(inscreverJogador(id, c.id, { porAdmin: false }))).toBe('VAGAS_ESGOTADAS');
    expect(await codigoDe(inscreverJogador(id, c.id, { porAdmin: true }))).toBe('VAGAS_ESGOTADAS');
    // Cancelar libera a vaga.
    await prisma.torneioJogador.deleteMany({ where: { torneioId: id, jogadorId: a.id } });
    await inscreverJogador(id, c.id, { porAdmin: false });
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(2);
  });

  it('cada inscrição incrementa a versão do torneio', async () => {
    const { id } = await novoTorneio();
    const v0 = await versao(id);
    await inscreverJogador(id, (await novoJogador('A')).id, { porAdmin: false });
    expect(await versao(id)).toBe(v0 + 1);
  });

  it('inscrições simultâneas não passam do limite', async () => {
    const { id } = await novoTorneio({ limiteVagas: 3 });
    const jogadores = await Promise.all(
      Array.from({ length: 8 }, (_, i) => novoJogador(`Concorrente ${i}`)),
    );
    const resultados = await Promise.all(
      jogadores.map((j) => codigoDe(inscreverJogador(id, j.id, { porAdmin: false }))),
    );
    expect(resultados.filter((r) => r === undefined)).toHaveLength(3);
    expect(resultados.filter((r) => r !== undefined)).toEqual(Array(5).fill('VAGAS_ESGOTADAS'));
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(3);
  });

  it('sem limite, inscrições simultâneas todas entram (com novas tentativas)', async () => {
    const { id } = await novoTorneio();
    const jogadores = await Promise.all(
      Array.from({ length: 6 }, (_, i) => novoJogador(`Simultâneo ${i}`)),
    );
    await Promise.all(jogadores.map((j) => inscreverJogador(id, j.id, { porAdmin: false })));
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(6);
  });

  it('inscrição que leu uma versão antiga é refeita e vê o limite novo', async () => {
    const { id } = await novoTorneio({ limiteVagas: 5 });
    const [a, b] = await Promise.all(['A', 'B'].map((n) => novoJogador(n)));
    await inscreverJogador(id, a.id, { porAdmin: false });

    // "Admin" segura a linha do torneio e, depois que B já leu a versão antiga, reduz o limite.
    let travou!: () => void;
    let liberar!: () => void;
    const travada = new Promise<void>((r) => (travou = r));
    const liberada = new Promise<void>((r) => (liberar = r));
    const admin = prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM \`Torneio\` WHERE id = ${id} FOR UPDATE`;
      travou();
      await liberada;
      await tx.torneio.update({
        where: { id },
        data: { limiteVagas: 1, versao: { increment: 1 } },
      });
    });
    await travada;

    const transacoes = vi.spyOn(prisma, '$transaction');
    const inscricao = codigoDe(inscreverJogador(id, b.id, { porAdmin: false }));
    await new Promise((r) => setTimeout(r, 300)); // B lê a versão antiga e espera no UPDATE
    liberar();
    await admin;

    expect(await inscricao).toBe('VAGAS_ESGOTADAS');
    expect(transacoes).toHaveBeenCalledTimes(2); // a 1ª tentativa falhou na versão
    transacoes.mockRestore();
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(1);
  });

  it('o limite não pode ficar abaixo dos inscritos nem ser menor que 2', async () => {
    const { id } = await novoTorneio();
    for (const n of ['A', 'B', 'C']) {
      await inscreverJogador(id, (await novoJogador(n)).id, { porAdmin: true });
    }
    expect(await codigoDe(atualizarTorneio(id, { limiteVagas: 2 }))).toBe(
      'LIMITE_ABAIXO_DOS_INSCRITOS',
    );
    const v = await versao(id);
    await atualizarTorneio(id, { limiteVagas: 3 });
    expect(await prisma.torneio.findUniqueOrThrow({ where: { id } })).toMatchObject({
      limiteVagas: 3,
      versao: v + 1,
    });
    await atualizarTorneio(id, { limiteVagas: null });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).limiteVagas).toBeNull();
    expect(await codigoDe(novoTorneio({ limiteVagas: 1 }))).toBe('DADOS_INVALIDOS');
    expect(await codigoDe(novoTorneio({ limiteVagas: 2.5 }))).toBe('DADOS_INVALIDOS');
  });
});

describe('check-in', () => {
  const checkinDe = async (torneioId: string, jogadorId: string) =>
    (
      await prisma.torneioJogador.findUniqueOrThrow({
        where: { torneioId_jogadorId: { torneioId, jogadorId } },
      })
    ).checkinEm;

  it('iniciar exige check-in liberado e ao menos 2 presentes', async () => {
    const { id } = await novoTorneio({ tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 });
    const js = await Promise.all(['A', 'B', 'C'].map((n) => novoJogador(n)));
    for (const j of js) await inscreverJogador(id, j.id, { porAdmin: false });
    expect(await codigoDe(iniciarTorneioReal(id))).toBe('INICIAR_SEM_CHECKIN');
    await liberarCheckin(id);
    expect(await codigoDe(iniciarTorneioReal(id))).toBe('POUCOS_JOGADORES');
    await marcarCheckin(id, await inscricaoDe(id, js[0].id), true);
    expect(await codigoDe(iniciarTorneioReal(id))).toBe('POUCOS_JOGADORES');
    await marcarCheckin(id, await inscricaoDe(id, js[1].id), true);
    await iniciarTorneioReal(id);
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).status).toBe('EM_ANDAMENTO');
  });

  it('rodadas do suíço contam só os presentes', async () => {
    const { id } = await novoTorneio({ qtdeRodadas: 2 });
    const js = await Promise.all(['A', 'B', 'C', 'D'].map((n) => novoJogador(n)));
    for (const j of js) await inscreverJogador(id, j.id, { porAdmin: false });
    await liberarCheckin(id);
    for (const j of js.slice(0, 3)) await marcarCheckin(id, await inscricaoDe(id, j.id), true);
    expect(await codigoDe(iniciarTorneioReal(id))).toBe('RODADAS_DEMAIS');
  });

  it('check-in só depois de liberado e pode ser desfeito', async () => {
    const { id } = await novoTorneio();
    const a = await novoJogador('A');
    await inscreverJogador(id, a.id, { porAdmin: false });
    const ins = await inscricaoDe(id, a.id);
    expect(await codigoDe(marcarCheckin(id, ins, true))).toBe('CHECKIN_NAO_LIBERADO');
    await liberarCheckin(id);
    await marcarCheckin(id, ins, true);
    expect(await checkinDe(id, a.id)).not.toBeNull();
    await marcarCheckin(id, ins, false);
    expect(await checkinDe(id, a.id)).toBeNull();
  });

  it('admin marca presença pela inscrição, só deste torneio', async () => {
    const { id } = await novoTorneio();
    const { id: outro } = await novoTorneio();
    const a = await novoJogador('A');
    await inscreverJogador(id, a.id, { porAdmin: true });
    const ins = await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId: id } });
    await liberarCheckin(outro);
    expect(await codigoDe(marcarCheckin(outro, ins.id, true))).toBe('INSCRICAO_NAO_ENCONTRADA');
    await liberarCheckin(id);
    await marcarCheckin(id, ins.id, true);
    expect(await checkinDe(id, a.id)).not.toBeNull();
  });

  it('inscrito pelo admin com o check-in liberado já entra presente; antes, não', async () => {
    const { id } = await novoTorneio();
    const [a, b, c] = await Promise.all(['A', 'B', 'C'].map((n) => novoJogador(n)));
    await inscreverJogador(id, a.id, { porAdmin: true });
    await liberarCheckin(id);
    await inscreverJogador(id, b.id, { porAdmin: true });
    await inscreverJogador(id, c.id, { porAdmin: false });
    expect(await checkinDe(id, a.id)).toBeNull();
    expect(await checkinDe(id, b.id)).not.toBeNull();
    expect(await checkinDe(id, c.id)).toBeNull();
  });

  it('liberar check-in de torneio iniciado lança TORNEIO_INICIADO', async () => {
    const { id } = await novoTorneio({ tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 });
    for (const n of ['A', 'B']) {
      await inscreverJogador(id, (await novoJogador(n)).id, { porAdmin: true });
    }
    await iniciarTorneio(id);
    expect(await codigoDe(liberarCheckin(id))).toBe('TORNEIO_INICIADO');
  });
});
