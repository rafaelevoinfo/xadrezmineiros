import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as acoes from '@/app/actions/torneio';
import {
  ajustarRatingAcao,
  buscarJogadoresAcao,
  criarEInscreverAcao,
  excluirTorneioAcao,
  finalizarTorneioAcao,
  gerarProximaRodadaAcao,
  iniciarTorneioAcao as iniciarTorneioAcaoReal,
  liberarCheckinAcao,
  marcarCheckinAdminAcao,
  inscreverAdminAcao,
  lancarResultadoAcao,
  removerInscritoAcao,
  retirarJogadorAcao,
  salvarTorneio,
} from '@/app/actions/torneio';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { mensagensErro } from '@/lib/erros';
import { partidasRodadaAdmin } from '@/lib/torneio/consultas';
import { confirmarTodos } from '../suporte/checkin';

/** Inicia como antes do check-in: todos os inscritos presentes (ver `confirmarTodos`). */
async function iniciarTorneioAcao(id: string): ReturnType<typeof iniciarTorneioAcaoReal> {
  await confirmarTodos(id);
  return iniciarTorneioAcaoReal(id);
}

vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

async function logar(role: 'ADMIN' | 'USUARIO') {
  const user = await prisma.user.create({
    data: { id: `u-${role}`, name: 'Org', email: `org-${role.toLowerCase()}@x.com`, role },
  });
  // Jogador da conta já existe: chamadas concorrentes não disputam a criação dele.
  await prisma.jogador.create({ data: { nome: 'Org', usuarioId: user.id } });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as never);
}

function formTorneio(campos: Record<string, string> = {}): FormData {
  const f = new FormData();
  const padrao: Record<string, string> = {
    nome: 'Teste',
    descricao: '',
    tipo: 'SUICO',
    qtdeRodadas: '3',
    ritmo: '10+0',
    local: 'Clube XV',
    dataInicio: '2026-12-20T20:00',
    inscricoesAbertas: 'on',
  };
  for (const [k, v] of Object.entries({ ...padrao, ...campos })) f.set(k, v);
  return f;
}

let contador = 0;
async function novoJogador(rating = 1500) {
  return prisma.jogador.create({ data: { nome: `J${++contador}`, sexo: 'M', rating } });
}

async function torneioCom(n: number, campos: Record<string, string> = {}) {
  const r = await salvarTorneio(null, formTorneio(campos));
  if (!r.ok) throw new Error(r.erro);
  const id = r.dados.id;
  for (let i = 0; i < n; i++) {
    const j = await novoJogador(1500 + i);
    const ri = await inscreverAdminAcao(id, j.id);
    if (!ri.ok) throw new Error(ri.erro);
  }
  return id;
}

async function jogosDaRodada(torneioId: string, numero: number) {
  return prisma.partida.findMany({
    where: { rodada: { torneioId, numero }, negrasId: { not: null } },
    orderBy: { idPartidaMotor: 'asc' },
  });
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('salvarTorneio', () => {
  it('cria com a data lida em São Paulo e depois edita', async () => {
    await logar('ADMIN');
    const r = await salvarTorneio(null, formTorneio({ nome: 'Novo' }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = await prisma.torneio.findUniqueOrThrow({ where: { id: r.dados.id } });
    expect(t).toMatchObject({ nome: 'Novo', descricao: null, qtdeRodadas: 3 });
    expect(t.dataInicio.toISOString()).toBe('2026-12-20T23:00:00.000Z');

    const e = await salvarTorneio(
      r.dados.id,
      formTorneio({ nome: 'Editado', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: '2' }),
    );
    expect(e).toEqual({ ok: true, dados: { id: r.dados.id } });
    expect(await prisma.torneio.findUniqueOrThrow({ where: { id: r.dados.id } })).toMatchObject({
      nome: 'Editado',
      tipo: 'PONTOS_CORRIDOS',
      qtdeRodadas: 2,
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/admin/torneios/${r.dados.id}`);
    expect(revalidatePath).toHaveBeenCalledWith(`/torneios/${r.dados.id}`);
  });

  it('dados inválidos devolvem a mensagem do esquema', async () => {
    await logar('ADMIN');
    const r = await salvarTorneio(null, formTorneio({ nome: '' }));
    expect(r).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
      erro: 'Informe o nome do torneio.',
    });
  });

  it('exige o local do evento', async () => {
    await logar('ADMIN');
    for (const local of ['', '   ']) {
      expect(await salvarTorneio(null, formTorneio({ local }))).toMatchObject({
        ok: false,
        codigo: 'DADOS_INVALIDOS',
        erro: 'Informe o local do evento.',
      });
    }
    expect(await prisma.torneio.count()).toBe(0);
  });

  it('torneio antigo sem local (default vazio) só salva depois de preenchê-lo', async () => {
    await logar('ADMIN');
    const { id } = await prisma.torneio.create({
      data: {
        nome: 'Antigo',
        tipo: 'SUICO',
        qtdeRodadas: 3,
        ritmo: '10+0',
        dataInicio: new Date('2026-12-20T20:00:00Z'),
      },
    });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).local).toBe('');
    const sem = formTorneio({ nome: 'Antigo' });
    sem.delete('local');
    expect(await salvarTorneio(id, sem)).toMatchObject({ codigo: 'DADOS_INVALIDOS' });
    expect(await salvarTorneio(id, formTorneio({ local: ' Clube XV ' }))).toMatchObject({
      ok: true,
    });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).local).toBe('Clube XV');
  });

  it('depois do início edita só os campos livres (os travados não vêm no form)', async () => {
    await logar('ADMIN');
    const id = await torneioCom(5);
    await iniciarTorneioAcao(id);
    const f = new FormData();
    f.set('nome', 'Renomeado');
    f.set('descricao', 'Agora com descrição');
    f.set('local', 'Clube XV');
    f.set('inscricao', 'Pix no local');
    f.set('regulamento', '## Regras\n\n1. Respeito');
    expect(await salvarTorneio(id, f)).toMatchObject({ ok: true });
    expect(await prisma.torneio.findUniqueOrThrow({ where: { id } })).toMatchObject({
      nome: 'Renomeado',
      descricao: 'Agora com descrição',
      local: 'Clube XV',
      inscricao: 'Pix no local',
      regulamento: '## Regras\n\n1. Respeito',
      inscricoesAbertas: false,
      status: 'EM_ANDAMENTO',
    });
  });
});

describe('inscrições pelo admin', () => {
  it('inscreve, ajusta rating e remove antes do início', async () => {
    await logar('ADMIN');
    const id = await torneioCom(0, { inscricoesAbertas: '' });
    const j = await novoJogador(1800);
    expect(await inscreverAdminAcao(id, j.id)).toMatchObject({ ok: true });
    const tj = await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId: id } });
    expect(await ajustarRatingAcao(tj.id, 1900)).toMatchObject({ ok: true });
    expect(
      (await prisma.torneioJogador.findUniqueOrThrow({ where: { id: tj.id } })).ratingInscricao,
    ).toBe(1900);
    expect(await ajustarRatingAcao(tj.id, -5)).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
    });
    expect(await removerInscritoAcao(id, j.id)).toMatchObject({ ok: true });
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(0);
  });

  it('já inscrito devolve JA_INSCRITO com mensagem em português', async () => {
    await logar('ADMIN');
    const id = await torneioCom(0);
    const j = await novoJogador();
    await inscreverAdminAcao(id, j.id);
    expect(await inscreverAdminAcao(id, j.id)).toEqual({
      ok: false,
      codigo: 'JA_INSCRITO',
      erro: mensagensErro.JA_INSCRITO,
    });
  });

  it('criarEInscreverAcao cria jogador sem conta (com e-mail) e inscreve', async () => {
    await logar('ADMIN');
    const id = await torneioCom(0);
    const f = new FormData();
    f.set('nome', 'Sem Conta');
    f.set('sexo', 'F');
    f.set('dataNascimento', '2000-01-01');
    f.set('rating', '1650');
    f.set('email', 'SemConta@X.com');
    expect(await criarEInscreverAcao(id, f)).toMatchObject({ ok: true });
    const j = await prisma.jogador.findFirstOrThrow({ where: { nome: 'Sem Conta' } });
    expect(j).toMatchObject({ usuarioId: null, email: 'semconta@x.com', rating: 1650 });
    expect(
      await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId: id, jogadorId: j.id } }),
    ).toMatchObject({ ratingInscricao: 1650 });
  });

  it('criarEInscreverAcao com dados inválidos não cria nada', async () => {
    await logar('ADMIN');
    const id = await torneioCom(0);
    const f = new FormData();
    f.set('nome', 'Sem Sexo');
    expect(await criarEInscreverAcao(id, f)).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
    });
    expect(await prisma.jogador.count({ where: { nome: 'Sem Sexo' } })).toBe(0);
  });

  it('depois do início, criarEInscreverAcao e inscreverAdminAcao incluem atrasado no suíço', async () => {
    await logar('ADMIN');
    const id = await torneioCom(6);
    await iniciarTorneioAcao(id);
    const f = new FormData();
    f.set('nome', 'Atrasado');
    f.set('sexo', 'M');
    f.set('dataNascimento', '2000-01-01');
    expect(await criarEInscreverAcao(id, f)).toMatchObject({ ok: true });
    const outro = await novoJogador();
    expect(await inscreverAdminAcao(id, outro.id)).toMatchObject({ ok: true });
    expect(await prisma.torneioJogador.count({ where: { torneioId: id } })).toBe(8);
  });

  it('em pontos corridos iniciado não cria o jogador e devolve ATRASADO_SO_SUICO', async () => {
    await logar('ADMIN');
    const id = await torneioCom(4, { tipo: 'PONTOS_CORRIDOS', qtdeRodadas: '1' });
    await iniciarTorneioAcao(id);
    const f = new FormData();
    f.set('nome', 'Tarde Demais');
    f.set('sexo', 'M');
    f.set('dataNascimento', '2000-01-01');
    expect(await criarEInscreverAcao(id, f)).toMatchObject({
      ok: false,
      codigo: 'ATRASADO_SO_SUICO',
    });
    expect(await prisma.jogador.count({ where: { nome: 'Tarde Demais' } })).toBe(0);
  });

  it('na última rodada do suíço não cria o jogador e devolve TORNEIO_NA_ULTIMA_RODADA', async () => {
    await logar('ADMIN');
    const id = await torneioCom(4, { qtdeRodadas: '1' });
    await iniciarTorneioAcao(id);
    const f = new FormData();
    f.set('nome', 'Na Última');
    f.set('sexo', 'M');
    f.set('dataNascimento', '2000-01-01');
    expect(await criarEInscreverAcao(id, f)).toMatchObject({
      ok: false,
      codigo: 'TORNEIO_NA_ULTIMA_RODADA',
    });
    expect(await prisma.jogador.count({ where: { nome: 'Na Última' } })).toBe(0);
    const outro = await novoJogador();
    expect(await inscreverAdminAcao(id, outro.id)).toMatchObject({
      ok: false,
      codigo: 'TORNEIO_NA_ULTIMA_RODADA',
    });
  });

  it('remover inscrito depois do início é recusado', async () => {
    await logar('ADMIN');
    const id = await torneioCom(5);
    await iniciarTorneioAcao(id);
    const tj = await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId: id } });
    expect(await removerInscritoAcao(id, tj.jogadorId)).toMatchObject({
      ok: false,
      codigo: 'TORNEIO_INICIADO',
    });
  });

  it('buscarJogadoresAcao devolve só campos necessários', async () => {
    await logar('ADMIN');
    await prisma.jogador.create({ data: { nome: 'Beatriz Souza', cpf: '52998224725', sexo: 'F' } });
    const r = await buscarJogadoresAcao('beatriz');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.dados).toHaveLength(1);
    expect(Object.keys(r.dados[0]).sort()).toEqual(['email', 'id', 'nome', 'rating']);
  });
});

describe('andamento', () => {
  it('poucos jogadores e rodadas demais têm mensagens explicativas', async () => {
    await logar('ADMIN');
    const id1 = await torneioCom(1);
    expect(await iniciarTorneioAcao(id1)).toMatchObject({
      ok: false,
      codigo: 'POUCOS_JOGADORES',
      erro: mensagensErro.POUCOS_JOGADORES,
    });
    const id2 = await torneioCom(4, { qtdeRodadas: '3' });
    expect(await iniciarTorneioAcao(id2)).toMatchObject({
      ok: false,
      codigo: 'RODADAS_DEMAIS',
      erro: mensagensErro.RODADAS_DEMAIS,
    });
  });

  it('resultado, correção, W.O., próxima rodada, retirada e finalização', async () => {
    await logar('ADMIN');
    const id = await torneioCom(5);
    expect(await iniciarTorneioAcao(id)).toEqual({ ok: true, dados: undefined });
    const [a, b] = await jogosDaRodada(id, 1);

    expect(await lancarResultadoAcao(a.id, '1-0', false)).toMatchObject({ ok: true });
    expect(await lancarResultadoAcao(a.id, '1/2-1/2', false)).toMatchObject({ ok: true });
    expect(await lancarResultadoAcao(b.id, '1/2-1/2', true)).toMatchObject({
      ok: false,
      codigo: 'WO_INVALIDO',
    });
    expect(await gerarProximaRodadaAcao(id, 1)).toMatchObject({
      ok: false,
      codigo: 'RODADA_INCOMPLETA',
    });
    expect(await lancarResultadoAcao(b.id, '0-1', true)).toMatchObject({ ok: true });
    expect(await prisma.partida.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({
      resultado: '1/2-1/2',
      wo: false,
    });
    expect(await prisma.partida.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({
      resultado: '0-1',
      wo: true,
    });
    expect(revalidatePath).toHaveBeenCalledWith(`/torneios/${id}`);

    expect(await gerarProximaRodadaAcao(id, 1)).toEqual({ ok: true, dados: undefined });
    const [c] = await jogosDaRodada(id, 2);
    expect(await retirarJogadorAcao(id, c.brancasId)).toMatchObject({ ok: true });
    const naTela = (await partidasRodadaAdmin(id, 2)).find((x) => x.id === c.id);
    expect(naTela).toMatchObject({
      brancas: { torneioJogadorId: c.brancasId, ativo: false },
      negras: { torneioJogadorId: c.negrasId, ativo: true },
      resultado: '0-1',
      wo: true,
    });
    expect(await prisma.partida.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({
      resultado: '0-1',
      wo: true,
    });
    for (const p of await jogosDaRodada(id, 2)) {
      if (p.resultado === null) await lancarResultadoAcao(p.id, '1-0', false);
    }
    expect(await finalizarTorneioAcao(id)).toMatchObject({ ok: true });
    expect((await prisma.torneio.findUniqueOrThrow({ where: { id } })).status).toBe('FINALIZADO');
  });

  it('duas gerações concorrentes da rodada 2 criam só uma rodada', async () => {
    await logar('ADMIN');
    const id = await torneioCom(5);
    await iniciarTorneioAcao(id);
    for (const p of await jogosDaRodada(id, 1)) await lancarResultadoAcao(p.id, '1-0', false);

    const rs = await Promise.all([gerarProximaRodadaAcao(id, 1), gerarProximaRodadaAcao(id, 1)]);

    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect(rs.filter((r) => !r.ok)).toEqual([
      { ok: false, codigo: 'RODADA_JA_GERADA', erro: mensagensErro.RODADA_JA_GERADA },
    ]);
    expect(await prisma.rodada.count({ where: { torneioId: id, numero: 2 } })).toBe(1);
    expect(await prisma.rodada.count({ where: { torneioId: id } })).toBe(2);
  });

  it('excluir só antes do início', async () => {
    await logar('ADMIN');
    const id = await torneioCom(5);
    await iniciarTorneioAcao(id);
    expect(await excluirTorneioAcao(id)).toMatchObject({ ok: false, codigo: 'TORNEIO_INICIADO' });
    const id2 = await torneioCom(0);
    expect(await excluirTorneioAcao(id2)).toMatchObject({ ok: true });
    expect(await prisma.torneio.count({ where: { id: id2 } })).toBe(0);
  });

  it('ids inválidos não chegam ao banco', async () => {
    await logar('ADMIN');
    expect(await iniciarTorneioAcao(42 as unknown as string)).toMatchObject({
      codigo: 'TORNEIO_NAO_ENCONTRADO',
    });
    expect(await lancarResultadoAcao('x', '1-0', false)).toMatchObject({
      codigo: 'PARTIDA_NAO_ENCONTRADA',
    });
    expect(await gerarProximaRodadaAcao('x', 1.5)).toMatchObject({ codigo: 'DADOS_INVALIDOS' });
  });
});

describe('autorização', () => {
  /** Cada action exportada, com argumentos plausíveis. */
  const chamadas: Record<string, (ctx: Ctx) => Promise<unknown>> = {
    salvarTorneio: (c) => salvarTorneio(c.torneioId, formTorneio({ nome: 'Hackeado' })),
    excluirTorneioAcao: (c) => excluirTorneioAcao(c.torneioId),
    iniciarTorneioAcao: (c) => iniciarTorneioAcaoReal(c.torneioId),
    liberarCheckinAcao: (c) => liberarCheckinAcao(c.torneioId),
    marcarCheckinAdminAcao: (c) => marcarCheckinAdminAcao(c.torneioId, c.torneioJogadorId, true),
    lancarResultadoAcao: (c) => lancarResultadoAcao(c.partidaId, '1-0', false),
    gerarProximaRodadaAcao: (c) => gerarProximaRodadaAcao(c.torneioId, 1),
    finalizarTorneioAcao: (c) => finalizarTorneioAcao(c.torneioId),
    inscreverAdminAcao: (c) => inscreverAdminAcao(c.torneioId, c.jogadorId),
    criarEInscreverAcao: (c) => {
      const f = new FormData();
      f.set('nome', 'Intruso');
      f.set('sexo', 'M');
      f.set('dataNascimento', '2000-01-01');
      return criarEInscreverAcao(c.torneioId, f);
    },
    removerInscritoAcao: (c) => removerInscritoAcao(c.torneioId, c.jogadorId),
    retirarJogadorAcao: (c) => retirarJogadorAcao(c.torneioId, c.torneioJogadorId),
    ajustarRatingAcao: (c) => ajustarRatingAcao(c.torneioJogadorId, 100),
    buscarJogadoresAcao: () => buscarJogadoresAcao(''),
  };
  type Ctx = { torneioId: string; partidaId: string; jogadorId: string; torneioJogadorId: string };

  it('a lista cobre todas as actions exportadas', () => {
    expect(Object.keys(chamadas).sort()).toEqual(Object.keys(acoes).sort());
  });

  it.each(Object.keys(chamadas))('%s devolve NAO_AUTORIZADO para não admin', async (nome) => {
    await logar('ADMIN');
    const torneioId = await torneioCom(5);
    await iniciarTorneioAcao(torneioId);
    const [p] = await jogosDaRodada(torneioId, 1);
    const tj = await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId } });
    const ctx: Ctx = {
      torneioId,
      partidaId: p.id,
      jogadorId: tj.jogadorId,
      torneioJogadorId: tj.id,
    };
    vi.restoreAllMocks();
    await prisma.jogador.deleteMany({ where: { usuarioId: 'u-ADMIN' } });
    await prisma.user.deleteMany();
    await logar('USUARIO');
    const antes = await retrato();
    vi.mocked(revalidatePath).mockClear();

    const r = await chamadas[nome](ctx);

    expect(r).toMatchObject({ ok: false, codigo: 'NAO_AUTORIZADO' });
    expect(await retrato()).toEqual(antes);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('sem sessão também devolve NAO_AUTORIZADO', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    expect(await iniciarTorneioAcao('x')).toMatchObject({ ok: false, codigo: 'NAO_AUTORIZADO' });
  });
});

/** Estado do banco relevante para as actions. */
async function retrato() {
  return {
    torneios: await prisma.torneio.findMany({ orderBy: { id: 'asc' } }),
    inscricoes: await prisma.torneioJogador.findMany({ orderBy: { id: 'asc' } }),
    rodadas: await prisma.rodada.findMany({ orderBy: { id: 'asc' } }),
    partidas: await prisma.partida.findMany({ orderBy: { id: 'asc' } }),
    jogadores: await prisma.jogador.findMany({ orderBy: { id: 'asc' } }),
  };
}
