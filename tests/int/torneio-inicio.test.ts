import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  atualizarTorneio,
  criarTorneio,
  excluirTorneio,
  inscreverJogador,
  iniciarTorneio,
  type DadosTorneio,
} from '@/lib/torneio/servico';

let contador = 0;

async function novoJogador(
  nome: string,
  extra: { sexo?: 'M' | 'F' | null; rating?: number | null } = {},
) {
  return prisma.jogador.create({
    data: { nome, sexo: 'sexo' in extra ? extra.sexo : 'M', rating: extra.rating ?? null },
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
