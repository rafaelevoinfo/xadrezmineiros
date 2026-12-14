import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { MotorTorneio } from '@/lib/torneio/motor';
import type { EstadoMotor } from '@/lib/torneio/tipos';
import {
  criarTorneio,
  finalizarTorneio,
  gerarProximaRodada,
  incluirJogadorAtrasado,
  inscreverJogador,
  iniciarTorneio as iniciarTorneioReal,
  lancarResultado,
  liberarCheckin,
  marcarCheckin,
  retirarJogador,
} from '@/lib/torneio/servico';
import { confirmarTodos, inscricaoDe } from '../suporte/checkin';

/** Inicia como antes do check-in: todos os inscritos presentes (ver `confirmarTodos`). */
async function iniciarTorneio(id: string): ReturnType<typeof iniciarTorneioReal> {
  await confirmarTodos(id);
  return iniciarTorneioReal(id);
}

let contador = 0;

async function novoJogador(rating = 1000) {
  return prisma.jogador.create({
    data: {
      nome: `Jogador ${++contador}`,
      sexo: 'M',
      rating,
      dataNascimento: new Date('2000-01-01'),
    },
  });
}

async function torneioIniciado(
  tipo: 'SUICO' | 'PONTOS_CORRIDOS',
  nJogadores: number,
  qtdeRodadas: number,
) {
  const { id } = await criarTorneio({
    nome: 'Torneio',
    descricao: null,
    tipo,
    qtdeRodadas,
    ritmo: '10+0',
    local: 'Clube XV',
    dataInicio: new Date('2026-12-20T20:00:00Z'),
    inscricoesAbertas: true,
  });
  for (let i = 0; i < nJogadores; i++) {
    const j = await novoJogador(1000 + i * 10);
    await inscreverJogador(id, j.id, { porAdmin: true });
  }
  await iniciarTorneio(id);
  return id;
}

function partidasDaRodada(torneioId: string, numero: number) {
  return prisma.partida.findMany({
    where: { rodada: { torneioId, numero } },
    orderBy: { idPartidaMotor: 'asc' },
  });
}

/** Partidas da rodada com dois jogadores (sem o bye). */
async function jogos(torneioId: string, numero: number) {
  return (await partidasDaRodada(torneioId, numero)).filter((p) => p.negrasId !== null);
}

async function completarRodada(torneioId: string, numero: number) {
  for (const p of await jogos(torneioId, numero)) {
    if (p.resultado === null) await lancarResultado(p.id, '1-0');
  }
}

function inscricao(id: string) {
  return prisma.torneioJogador.findUniqueOrThrow({ where: { id } });
}

function torneio(id: string) {
  return prisma.torneio.findUniqueOrThrow({ where: { id } });
}

async function codigoDe(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return (e as { codigo?: string }).codigo;
  }
  return undefined;
}

describe('lancarResultado', () => {
  it('lancarResultado grava resultado e atualiza pontos', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    await lancarResultado(p.id, '1-0');
    const gravada = await prisma.partida.findUniqueOrThrow({ where: { id: p.id } });
    expect(gravada.resultado).toBe('1-0');
    expect(gravada.wo).toBe(false);
    expect((await inscricao(p.brancasId)).pontos).toBe(1);
    expect((await inscricao(p.negrasId!)).pontos).toBe(0);
  });

  it('lancarResultado com wo grava wo=true', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    await lancarResultado(p.id, '0-1', { wo: true });
    const gravada = await prisma.partida.findUniqueOrThrow({ where: { id: p.id } });
    expect(gravada.resultado).toBe('0-1');
    expect(gravada.wo).toBe(true);
    expect((await inscricao(p.negrasId!)).pontos).toBe(1);
  });

  it('W.O. com empate é recusado', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    expect(await codigoDe(lancarResultado(p.id, '1/2-1/2', { wo: true }))).toBe('WO_INVALIDO');
    expect((await prisma.partida.findUniqueOrThrow({ where: { id: p.id } })).resultado).toBeNull();
  });

  it('corrigir resultado', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    await lancarResultado(p.id, '1-0', { wo: true });
    await lancarResultado(p.id, '0-1');
    const gravada = await prisma.partida.findUniqueOrThrow({ where: { id: p.id } });
    expect(gravada.resultado).toBe('0-1');
    expect(gravada.wo).toBe(false);
    expect((await inscricao(p.brancasId)).pontos).toBe(0);
    expect((await inscricao(p.negrasId!)).pontos).toBe(1);
  });

  it('lancarResultado em rodada anterior é recusado', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const [p] = await jogos(id, 1);
    expect(await codigoDe(lancarResultado(p.id, '0-1'))).toBe('RODADA_ENCERRADA');
    expect((await prisma.partida.findUniqueOrThrow({ where: { id: p.id } })).resultado).toBe('1-0');
  });

  it('lancarResultado em partida bye é recusado', async () => {
    const id = await torneioIniciado('SUICO', 5, 2);
    const bye = (await partidasDaRodada(id, 1)).find((p) => p.negrasId === null)!;
    expect(await codigoDe(lancarResultado(bye.id, '1-0'))).toBe('PARTIDA_BYE');
  });

  it('partida inexistente e resultado inválido são recusados', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    expect(await codigoDe(lancarResultado('nao-existe', '1-0'))).toBe('PARTIDA_NAO_ENCONTRADA');
    expect(await codigoDe(lancarResultado(p.id, '2-0' as never))).toBe('DADOS_INVALIDOS');
  });

  it('suíço grande: dois lançamentos concorrentes em mesas diferentes', async () => {
    const id = await torneioIniciado('SUICO', 60, 5);
    const [mesa1, mesa2, mesa3] = await jogos(id, 1);
    await lancarResultado(mesa3.id, '1/2-1/2');

    const r = await Promise.allSettled([
      lancarResultado(mesa1.id, '1-0'),
      lancarResultado(mesa2.id, '0-1'),
    ]);
    expect(r.map((x) => (x.status === 'rejected' ? String(x.reason) : 'ok'))).toEqual(['ok', 'ok']);

    const t = await torneio(id);
    const esperado = MotorTorneio.carregar(t.estadoPareamento as EstadoMotor).classificacao();
    const gravado = await prisma.torneioJogador.findMany({ where: { torneioId: id } });
    expect(gravado).toHaveLength(60);
    const porId = new Map(gravado.map((g) => [g.id, g]));
    for (const l of esperado) {
      const g = porId.get(l.jogadorId)!;
      expect({
        pontos: g.pontos,
        ordem: g.ordem,
        ativo: g.ativo,
        desempates: g.desempates,
      }).toEqual({ pontos: l.pontos, ordem: l.posicao, ativo: l.ativo, desempates: l.desempates });
    }
    expect((await inscricao(mesa1.brancasId)).pontos).toBe(1);
    expect((await inscricao(mesa2.negrasId!)).pontos).toBe(1);
    expect((await inscricao(mesa3.brancasId)).pontos).toBe(0.5);
    expect(gravado.reduce((s, g) => s + g.pontos, 0)).toBe(3);
  }, 180_000);
});

describe('gerarProximaRodada', () => {
  it('gerarProximaRodada exige rodada completa', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    await lancarResultado(p.id, '1-0');
    expect(await codigoDe(gerarProximaRodada(id, 1))).toBe('RODADA_INCOMPLETA');
    expect((await torneio(id)).rodadaAtual).toBe(1);
    expect(await prisma.rodada.count({ where: { torneioId: id } })).toBe(1);
  });

  it('gerarProximaRodada cria rodada 2', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const t = await torneio(id);
    expect(t.rodadaAtual).toBe(2);
    const rodada2 = await partidasDaRodada(id, 2);
    expect(rodada2).toHaveLength(2);
    expect(rodada2.every((p) => p.resultado === null && p.negrasId !== null)).toBe(true);
    const motor = MotorTorneio.carregar(t.estadoPareamento as EstadoMotor);
    expect(motor.rodadaAtual()).toBe(2);
  });

  it('clique duplo', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    const r = await Promise.allSettled([gerarProximaRodada(id, 1), gerarProximaRodada(id, 1)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    const rejeitada = r.find((x) => x.status === 'rejected') as PromiseRejectedResult;
    expect((rejeitada.reason as { codigo?: string }).codigo).toBe('RODADA_JA_GERADA');
    expect(await prisma.rodada.count({ where: { torneioId: id } })).toBe(2);
    expect(await partidasDaRodada(id, 2)).toHaveLength(2);
  });

  it('na última rodada lança TORNEIO_NA_ULTIMA_RODADA', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    await completarRodada(id, 2);
    expect(await codigoDe(gerarProximaRodada(id, 2))).toBe('TORNEIO_NA_ULTIMA_RODADA');
  });

  it('pontos corridos: as partidas criadas refletem o motor, com bye do retirado', async () => {
    const id = await torneioIniciado('PONTOS_CORRIDOS', 4, 1);
    const [p] = await jogos(id, 1);
    await retirarJogador(id, p.brancasId);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const t = await torneio(id);
    const motor = MotorTorneio.carregar(t.estadoPareamento as EstadoMotor);
    const esperado = motor
      .partidasDaRodada(2)
      .map((m) => ({
        idPartidaMotor: m.idPartidaMotor,
        brancasId: m.brancasId,
        negrasId: m.negrasId,
        resultado: m.resultado,
      }))
      .sort((a, b) => a.idPartidaMotor.localeCompare(b.idPartidaMotor));
    const gravado = (await partidasDaRodada(id, 2))
      .map((m) => ({
        idPartidaMotor: m.idPartidaMotor,
        brancasId: m.brancasId,
        negrasId: m.negrasId,
        resultado: m.resultado,
      }))
      .sort((a, b) => a.idPartidaMotor.localeCompare(b.idPartidaMotor));
    expect(gravado).toEqual(esperado);
    const bye = gravado.filter((m) => m.negrasId === null);
    expect(bye).toHaveLength(1);
    expect(bye[0].resultado).toBe('bye');
    expect(gravado.some((m) => m.brancasId === p.brancasId || m.negrasId === p.brancasId)).toBe(
      false,
    );
  });
});

describe('finalizarTorneio', () => {
  it('finalizarTorneio', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const [p] = await jogos(id, 2);
    await lancarResultado(p.id, '1-0');
    expect(await codigoDe(finalizarTorneio(id))).toBe('RODADA_INCOMPLETA');
    expect((await torneio(id)).status).toBe('EM_ANDAMENTO');

    await completarRodada(id, 2);
    await finalizarTorneio(id);
    expect((await torneio(id)).status).toBe('FINALIZADO');
    const classificacao = await prisma.torneioJogador.findMany({
      where: { torneioId: id },
      orderBy: { ordem: 'asc' },
    });
    expect(classificacao.map((c) => c.ordem)).toEqual([1, 2, 3, 4]);
    const pontos = classificacao.map((c) => c.pontos);
    expect(pontos).toEqual([...pontos].sort((a, b) => b - a));
    expect(pontos.reduce((a, b) => a + b, 0)).toBe(4);
    expect(classificacao[0].pontos).toBe(Math.max(...pontos));
    expect(classificacao.every((c) => c.ativo)).toBe(true);

    expect(await codigoDe(finalizarTorneio(id))).toBe('TORNEIO_FINALIZADO');
    expect(await codigoDe(lancarResultado(p.id, '0-1'))).toBe('TORNEIO_FINALIZADO');
  });

  it('SEM_EMPARCEIRAMENTO propaga e permite finalizar', async () => {
    // Suíço de 4 × 2: retirando os dois jogadores de uma mesa da rodada 1, sobram dois
    // ativos que já se enfrentaram, e a rodada 2 não tem emparceiramento possível.
    const id = await torneioIniciado('SUICO', 4, 2);
    const [mesa1, mesa2] = await jogos(id, 1);
    await lancarResultado(mesa1.id, '1-0');
    await retirarJogador(id, mesa2.brancasId);
    await retirarJogador(id, mesa2.negrasId!);
    expect(await codigoDe(gerarProximaRodada(id, 1))).toBe('SEM_EMPARCEIRAMENTO');
    expect((await torneio(id)).rodadaAtual).toBe(1);
    expect(await prisma.rodada.count({ where: { torneioId: id } })).toBe(1);

    await finalizarTorneio(id);
    const t = await torneio(id);
    expect(t.status).toBe('FINALIZADO');
    const ordens = await prisma.torneioJogador.findMany({
      where: { torneioId: id },
      orderBy: { ordem: 'asc' },
    });
    expect(ordens.map((o) => o.ordem)).toEqual([1, 2, 3, 4]);
    expect((await inscricao(mesa1.brancasId)).pontos).toBe(1);
    expect((await inscricao(mesa2.brancasId)).ativo).toBe(false);
    expect((await inscricao(mesa2.negrasId!)).ativo).toBe(false);
  });
});

describe('incluirJogadorAtrasado', () => {
  it('incluirJogadorAtrasado no suíço', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const atrasado = await novoJogador(1500);
    await incluirJogadorAtrasado(id, atrasado.id);
    const ins = await prisma.torneioJogador.findUniqueOrThrow({
      where: { torneioId_jogadorId: { torneioId: id, jogadorId: atrasado.id } },
    });
    expect(ins.ativo).toBe(true);
    expect(ins.pontos).toBe(0);
    expect(ins.ratingInscricao).toBe(1500);
    expect(ins.ordem).toBeGreaterThan(0);
    expect(await partidasDaRodada(id, 1)).toHaveLength(2);
    expect(await codigoDe(incluirJogadorAtrasado(id, atrasado.id))).toBe('JA_INSCRITO');

    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const rodada2 = await partidasDaRodada(id, 2);
    expect(rodada2).toHaveLength(3);
    expect(rodada2.some((p) => p.brancasId === ins.id || p.negrasId === ins.id)).toBe(true);
  });

  it('incluirJogadorAtrasado na última rodada lança TORNEIO_NA_ULTIMA_RODADA', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const atrasado = await novoJogador();
    expect(await codigoDe(incluirJogadorAtrasado(id, atrasado.id))).toBe(
      'TORNEIO_NA_ULTIMA_RODADA',
    );
    expect(await prisma.torneioJogador.count({ where: { jogadorId: atrasado.id } })).toBe(0);
  });

  it('incluirJogadorAtrasado em pontos corridos lança ATRASADO_SO_SUICO', async () => {
    const id = await torneioIniciado('PONTOS_CORRIDOS', 4, 1);
    const atrasado = await novoJogador();
    expect(await codigoDe(incluirJogadorAtrasado(id, atrasado.id))).toBe('ATRASADO_SO_SUICO');
    expect(await prisma.torneioJogador.count({ where: { jogadorId: atrasado.id } })).toBe(0);
  });

  it('incluirJogadorAtrasado em torneio não iniciado ou finalizado é recusado', async () => {
    const { id: criado } = await criarTorneio({
      nome: 'T',
      tipo: 'SUICO',
      qtdeRodadas: 2,
      ritmo: '10+0',
      local: 'Clube XV',
      dataInicio: new Date('2026-12-20T20:00:00Z'),
      inscricoesAbertas: true,
    });
    const atrasado = await novoJogador();
    expect(await codigoDe(incluirJogadorAtrasado(criado, atrasado.id))).toBe(
      'TORNEIO_NAO_INICIADO',
    );
    const id = await torneioIniciado('SUICO', 4, 2);
    await completarRodada(id, 1);
    await finalizarTorneio(id);
    expect(await codigoDe(incluirJogadorAtrasado(id, atrasado.id))).toBe('TORNEIO_FINALIZADO');
  });
});

describe('retirarJogador', () => {
  it('retirarJogador com partida pendente dá W.O. ao adversário', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const [p] = await jogos(id, 1);
    await retirarJogador(id, p.negrasId!);
    const gravada = await prisma.partida.findUniqueOrThrow({ where: { id: p.id } });
    expect(gravada.resultado).toBe('1-0');
    expect(gravada.wo).toBe(true);
    expect((await inscricao(p.brancasId)).pontos).toBe(1);
    expect((await inscricao(p.negrasId!)).ativo).toBe(false);
  });

  it('retirarJogador é definitivo', async () => {
    const id = await torneioIniciado('SUICO', 6, 2);
    const [p] = await jogos(id, 1);
    await retirarJogador(id, p.brancasId);
    expect((await inscricao(p.brancasId)).ativo).toBe(false);
    const gravada = await prisma.partida.findUniqueOrThrow({ where: { id: p.id } });
    expect(gravada.resultado).toBe('0-1');
    expect(gravada.wo).toBe(true);
    expect(await codigoDe(lancarResultado(p.id, '1-0'))).toBe('JOGADOR_RETIRADO');
    expect(await codigoDe(retirarJogador(id, p.brancasId))).toBe('JOGADOR_RETIRADO');

    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    expect((await inscricao(p.brancasId)).ativo).toBe(false);
    const rodada2 = await partidasDaRodada(id, 2);
    expect(rodada2.some((x) => x.brancasId === p.brancasId || x.negrasId === p.brancasId)).toBe(
      false,
    );
  });

  it('retirarJogador de inscrição inexistente lança INSCRICAO_NAO_ENCONTRADA', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    expect(await codigoDe(retirarJogador(id, 'nao-existe'))).toBe('INSCRICAO_NAO_ENCONTRADA');
  });
});

describe('check-in: ausentes e atrasados', () => {
  /** Suíço de 2 rodadas com 5 inscritos; só os 4 primeiros fazem check-in. */
  async function comUmAusente() {
    const { id } = await criarTorneio({
      nome: 'Com ausente',
      tipo: 'SUICO',
      qtdeRodadas: 2,
      ritmo: '10+0',
      local: 'Clube XV',
      dataInicio: new Date('2026-12-20T20:00:00Z'),
      inscricoesAbertas: true,
    });
    const jogadores = [];
    for (let i = 0; i < 5; i++) {
      const j = await novoJogador(1000 + i * 10);
      await inscreverJogador(id, j.id, { porAdmin: false });
      jogadores.push(j);
    }
    await liberarCheckin(id);
    for (const j of jogadores.slice(0, 4))
      await marcarCheckin(id, await inscricaoDe(id, j.id), true);
    await iniciarTorneioReal(id);
    return { id, ausente: jogadores[4] };
  }

  it('quem não fez check-in fica ausente e fora das partidas', async () => {
    const { id, ausente } = await comUmAusente();
    const ins = await prisma.torneioJogador.findUniqueOrThrow({
      where: { torneioId_jogadorId: { torneioId: id, jogadorId: ausente.id } },
    });
    expect(ins).toMatchObject({ ausente: true, ativo: false, checkinEm: null });
    const partidas = await partidasDaRodada(id, 1);
    expect(partidas).toHaveLength(2); // 4 presentes, sem bye
    expect(partidas.some((p) => p.brancasId === ins.id || p.negrasId === ins.id)).toBe(false);
  });

  it('ausente que chega entra como atrasado, com check-in, na rodada seguinte', async () => {
    const { id, ausente } = await comUmAusente();
    await incluirJogadorAtrasado(id, ausente.id);
    const ins = await prisma.torneioJogador.findUniqueOrThrow({
      where: { torneioId_jogadorId: { torneioId: id, jogadorId: ausente.id } },
    });
    expect(ins).toMatchObject({ ausente: false, ativo: true });
    expect(ins.checkinEm).not.toBeNull();
    expect(await codigoDe(incluirJogadorAtrasado(id, ausente.id))).toBe('JA_INSCRITO');
    await completarRodada(id, 1);
    await gerarProximaRodada(id, 1);
    const rodada2 = await partidasDaRodada(id, 2);
    expect(rodada2.some((p) => p.brancasId === ins.id || p.negrasId === ins.id)).toBe(true);
  });

  it('jogador novo incluído depois do início já conta com check-in', async () => {
    const id = await torneioIniciado('SUICO', 4, 2);
    const novo = await novoJogador(1500);
    await incluirJogadorAtrasado(id, novo.id);
    const ins = await prisma.torneioJogador.findUniqueOrThrow({
      where: { torneioId_jogadorId: { torneioId: id, jogadorId: novo.id } },
    });
    expect(ins.checkinEm).not.toBeNull();
    expect(ins.ausente).toBe(false);
  });
});
