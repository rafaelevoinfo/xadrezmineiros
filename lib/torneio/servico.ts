import { z } from 'zod';
import { perfilCompleto } from '@/lib/perfil';
import { Prisma } from '@/generated/prisma/client';
import { prisma, type Tx } from '@/lib/db';
import { ErroDominio } from '@/lib/erros';
import { MotorTorneio } from './motor';
import type { EstadoMotor, ResultadoPartida } from './tipos';

export interface DadosTorneio {
  nome: string;
  descricao?: string | null;
  local: string;
  inscricao?: string | null;
  regulamento?: string | null;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  qtdeRodadas: number;
  ritmo: string;
  dataInicio: Date;
  inscricoesAbertas: boolean;
  /** Jogadores veem a classificação durante o torneio (finalizado, sempre veem). */
  classificacaoPublica?: boolean;
  /** Sem valor (`null`/ausente) = sem limite. */
  limiteVagas?: number | null;
}

export const esquemaTorneio = z
  .object({
    nome: z.string().trim().min(1, 'Informe o nome do torneio.'),
    descricao: z.string().nullish(),
    local: z
      .string({ error: 'Informe o local do evento.' })
      .trim()
      .min(1, 'Informe o local do evento.')
      .max(255, 'O local está longo demais (máx. 255 caracteres).'),
    inscricao: z.string().max(10_000, 'As informações de inscrição estão longas demais.').nullish(),
    regulamento: z.string().max(60_000, 'O regulamento está longo demais.').nullish(),
    tipo: z.enum(['SUICO', 'PONTOS_CORRIDOS'], { error: 'Tipo de torneio inválido.' }),
    qtdeRodadas: z
      .number({ error: 'Informe a quantidade de rodadas.' })
      .int('Quantidade de rodadas inválida.'),
    ritmo: z.string().trim().min(1, 'Informe o ritmo de jogo.'),
    dataInicio: z.date({ error: 'Informe a data de início.' }),
    inscricoesAbertas: z.boolean(),
    classificacaoPublica: z.boolean().optional(),
    limiteVagas: z
      .number({ error: 'Limite de vagas inválido.' })
      .int('O limite de vagas deve ser um número inteiro.')
      .min(2, 'O limite de vagas deve ser de pelo menos 2.')
      .max(1000, 'O limite de vagas é de no máximo 1000.')
      .nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.tipo === 'PONTOS_CORRIDOS' && ![1, 2].includes(d.qtdeRodadas)) {
      ctx.addIssue({
        code: 'custom',
        path: ['qtdeRodadas'],
        message: 'Pontos corridos permite apenas 1 ou 2 turnos.',
      });
    }
    if (d.tipo === 'SUICO' && (d.qtdeRodadas < 1 || d.qtdeRodadas > 15)) {
      ctx.addIssue({
        code: 'custom',
        path: ['qtdeRodadas'],
        message: 'O suíço permite de 1 a 15 rodadas.',
      });
    }
  });

function validar(d: unknown): DadosTorneio {
  const r = esquemaTorneio.safeParse(d);
  if (!r.success) throw new ErroDominio('DADOS_INVALIDOS', r.error.issues[0].message);
  return r.data;
}

/**
 * Opções das transações do serviço. O padrão do Prisma (5 s, 2 s de espera) estoura quando
 * dois cliques simultâneos esperam o `FOR UPDATE` um do outro num torneio grande.
 */
export const OPCOES_TX = { timeout: 20_000, maxWait: 10_000 } as const;

/**
 * Trava a linha do torneio (`SELECT ... FOR UPDATE`) e a devolve já lida. Serializa operações
 * concorrentes sobre o mesmo torneio; deve ser a primeira leitura da transação.
 */
export async function bloquearTorneio(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM \`Torneio\` WHERE id = ${id} FOR UPDATE`;
  const torneio = await tx.torneio.findUnique({ where: { id } });
  if (!torneio) throw new ErroDominio('TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
  return torneio;
}

async function bloquearTorneioCriado(tx: Tx, id: string) {
  const torneio = await bloquearTorneio(tx, id);
  if (torneio.status !== 'CRIADO') {
    throw new ErroDominio('TORNEIO_INICIADO', 'O torneio já foi iniciado.');
  }
  return torneio;
}

export async function criarTorneio(d: DadosTorneio): Promise<{ id: string }> {
  const v = validar(d);
  const { id } = await prisma.torneio.create({
    data: {
      ...v,
      descricao: v.descricao ?? null,
      inscricao: v.inscricao ?? null,
      regulamento: v.regulamento ?? null,
      limiteVagas: v.limiteVagas ?? null,
      classificacaoPublica: v.classificacaoPublica ?? false,
    },
    select: { id: true },
  });
  return { id };
}

const CAMPOS_EDITAVEIS_APOS_INICIO = [
  'nome',
  'descricao',
  'local',
  'inscricao',
  'regulamento',
  'inscricoesAbertas',
  'classificacaoPublica',
];

function igual(a: unknown, b: unknown): boolean {
  return a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
}

export async function atualizarTorneio(id: string, d: Partial<DadosTorneio>): Promise<void> {
  await prisma.$transaction((tx) => atualizarNaTransacao(tx, id, d), OPCOES_TX);
}

async function atualizarNaTransacao(tx: Tx, id: string, d: Partial<DadosTorneio>): Promise<void> {
  const atual = await bloquearTorneio(tx, id);
  const campos = Object.entries(d).filter(([, v]) => v !== undefined);
  if (atual.status !== 'CRIADO') {
    const bloqueado = campos.some(
      ([k, v]) =>
        !CAMPOS_EDITAVEIS_APOS_INICIO.includes(k) && !igual(v, atual[k as keyof typeof atual]),
    );
    if (bloqueado) throw new ErroDominio('TORNEIO_INICIADO', 'O torneio já foi iniciado.');
  }
  const mesclado = validar({
    nome: atual.nome,
    descricao: atual.descricao,
    local: atual.local,
    inscricao: atual.inscricao,
    regulamento: atual.regulamento,
    tipo: atual.tipo,
    qtdeRodadas: atual.qtdeRodadas,
    ritmo: atual.ritmo,
    dataInicio: atual.dataInicio,
    inscricoesAbertas: atual.inscricoesAbertas,
    limiteVagas: atual.limiteVagas,
    classificacaoPublica: atual.classificacaoPublica,
    ...Object.fromEntries(campos),
  });
  if (atual.status !== 'CRIADO') {
    await tx.torneio.update({
      where: { id },
      data: {
        nome: mesclado.nome,
        descricao: mesclado.descricao ?? null,
        local: mesclado.local,
        inscricao: mesclado.inscricao ?? null,
        regulamento: mesclado.regulamento ?? null,
        inscricoesAbertas: mesclado.inscricoesAbertas,
        classificacaoPublica: mesclado.classificacaoPublica,
        versao: { increment: 1 },
      },
    });
    return;
  }
  const limite = mesclado.limiteVagas ?? null;
  if (limite !== null) {
    const inscritos = await tx.torneioJogador.count({ where: { torneioId: id } });
    if (limite < inscritos) {
      throw new ErroDominio(
        'LIMITE_ABAIXO_DOS_INSCRITOS',
        `O torneio já tem ${inscritos} inscritos; o limite de vagas não pode ser menor que isso.`,
      );
    }
  }
  await tx.torneio.update({
    where: { id },
    data: {
      ...mesclado,
      descricao: mesclado.descricao ?? null,
      inscricao: mesclado.inscricao ?? null,
      regulamento: mesclado.regulamento ?? null,
      limiteVagas: limite,
      versao: { increment: 1 },
    },
  });
}

export async function excluirTorneio(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await bloquearTorneioCriado(tx, id);
    await tx.torneio.delete({ where: { id } });
  }, OPCOES_TX);
}

/** Tentativas de `inscreverJogador` quando outra escrita muda o torneio no meio (trava otimista). */
export const TENTATIVAS_INSCRICAO = 10;

/** Outra transação mudou a versão do torneio entre a leitura e a gravação. */
class ConflitoVersao extends Error {}

/**
 * Inscreve com trava otimista: lê o torneio (com a `versao`), valida status, abertura, regulamento,
 * perfil e vagas, e grava com `UPDATE … WHERE versao = <lida>`. Se outra escrita mudou o torneio
 * no meio (outra inscrição, edição do limite, início), nenhuma linha é afetada e a tentativa recomeça
 * numa transação nova, que relê tudo. O limite vale também para o admin (ele pode aumentá-lo).
 */
export async function inscreverJogador(
  torneioId: string,
  jogadorId: string,
  opcoes: { porAdmin: boolean; aceitouRegulamento?: boolean },
): Promise<void> {
  for (let tentativa = 1; ; tentativa++) {
    try {
      await prisma.$transaction(
        (tx) => tentarInscrever(tx, torneioId, jogadorId, opcoes),
        OPCOES_TX,
      );
      return;
    } catch (e) {
      if (!(e instanceof ConflitoVersao)) throw e;
      if (tentativa >= TENTATIVAS_INSCRICAO) {
        throw new ErroDominio(
          'CONFLITO_INSCRICAO',
          'Muitas inscrições ao mesmo tempo neste torneio. Tente de novo.',
        );
      }
      // Espera curta e aleatória para os concorrentes não colidirem de novo.
      await new Promise((r) => setTimeout(r, Math.random() * 20 * tentativa));
    }
  }
}

async function tentarInscrever(
  tx: Tx,
  torneioId: string,
  jogadorId: string,
  opcoes: { porAdmin: boolean; aceitouRegulamento?: boolean },
): Promise<void> {
  const torneio = await tx.torneio.findUnique({
    where: { id: torneioId },
    select: {
      status: true,
      inscricoesAbertas: true,
      regulamento: true,
      limiteVagas: true,
      checkinLiberado: true,
      versao: true,
    },
  });
  if (!torneio) throw new ErroDominio('TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
  if (torneio.status !== 'CRIADO') {
    throw new ErroDominio('TORNEIO_INICIADO', 'O torneio já foi iniciado.');
  }
  if (!opcoes.porAdmin && !torneio.inscricoesAbertas) {
    throw new ErroDominio('INSCRICOES_FECHADAS', 'As inscrições deste torneio estão fechadas.');
  }
  if (!opcoes.porAdmin && torneio.regulamento?.trim() && !opcoes.aceitouRegulamento) {
    throw new ErroDominio(
      'REGULAMENTO_NAO_ACEITO',
      'Confirme que leu o regulamento para se inscrever.',
    );
  }
  const jogador = await tx.jogador.findUnique({ where: { id: jogadorId } });
  if (!jogador) throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
  if (!opcoes.porAdmin && !perfilCompleto(jogador)) {
    throw new ErroDominio('PERFIL_INCOMPLETO', 'Complete seu perfil antes de se inscrever.');
  }
  const existente = await tx.torneioJogador.findUnique({
    where: { torneioId_jogadorId: { torneioId, jogadorId } },
  });
  if (existente) throw new ErroDominio('JA_INSCRITO', 'Jogador já inscrito neste torneio.');
  if (torneio.limiteVagas !== null) {
    const inscritos = await tx.torneioJogador.count({ where: { torneioId } });
    if (inscritos >= torneio.limiteVagas) {
      throw new ErroDominio('VAGAS_ESGOTADAS', 'As vagas deste torneio estão esgotadas.');
    }
  }
  // Trava otimista: só grava se ninguém mudou o torneio desde a leitura acima.
  const { count } = await tx.torneio.updateMany({
    where: { id: torneioId, versao: torneio.versao, status: 'CRIADO' },
    data: { versao: { increment: 1 } },
  });
  if (count === 0) throw new ConflitoVersao();
  await tx.torneioJogador.create({
    data: {
      torneioId,
      jogadorId,
      ratingInscricao: jogador.rating ?? 0,
      // Inscrito pelo admin com o check-in aberto: está no local, já entra presente.
      checkinEm: opcoes.porAdmin && torneio.checkinLiberado ? new Date() : null,
    },
  });
}

// --- Check-in ---------------------------------------------------------------------------

/** Libera o check-in (idempotente). Sem ele o torneio não pode ser iniciado. */
export async function liberarCheckin(torneioId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await bloquearTorneioCriado(tx, torneioId);
    await tx.torneio.update({
      where: { id: torneioId },
      data: { checkinLiberado: true, versao: { increment: 1 } },
    });
  }, OPCOES_TX);
}

/**
 * Marca ou desmarca a presença de uma inscrição, só com o check-in liberado e antes do início.
 * Só o admin faz o check-in (ele confirma, por exemplo, quem pagou a inscrição).
 */
export async function marcarCheckin(
  torneioId: string,
  torneioJogadorId: string,
  presente: boolean,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const torneio = await bloquearTorneioCriado(tx, torneioId);
    if (!torneio.checkinLiberado) {
      throw new ErroDominio(
        'CHECKIN_NAO_LIBERADO',
        'O check-in deste torneio ainda não foi liberado.',
      );
    }
    const { count } = await tx.torneioJogador.updateMany({
      where: { torneioId, id: torneioJogadorId },
      data: { checkinEm: presente ? new Date() : null },
    });
    if (count === 0) {
      throw new ErroDominio('INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
    }
  }, OPCOES_TX);
}

export async function cancelarInscricao(torneioId: string, jogadorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await bloquearTorneioCriado(tx, torneioId);
    await tx.torneioJogador.deleteMany({ where: { torneioId, jogadorId } });
  }, OPCOES_TX);
}

export async function ajustarRatingInscricao(
  torneioJogadorId: string,
  rating: number,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const inscricao = await tx.torneioJogador.findUnique({ where: { id: torneioJogadorId } });
    if (!inscricao) throw new ErroDominio('INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
    await bloquearTorneioCriado(tx, inscricao.torneioId);
    await tx.torneioJogador.update({
      where: { id: torneioJogadorId },
      data: { ratingInscricao: rating },
    });
  }, OPCOES_TX);
}

/**
 * Grava pontos, ordem, desempates e ativo de cada `TorneioJogador` a partir do motor, numa única
 * instrução (um `UPDATE` por jogador levava segundos em torneios grandes).
 */
export async function atualizarClassificacao(
  tx: Tx,
  torneioId: string,
  motor: MotorTorneio,
): Promise<void> {
  const linhas = motor.classificacao();
  if (linhas.length === 0) return;
  const casos = (valor: (l: (typeof linhas)[number]) => Prisma.Sql) =>
    Prisma.join(
      linhas.map((l) => Prisma.sql`WHEN ${l.jogadorId} THEN ${valor(l)}`),
      ' ',
    );
  await tx.$executeRaw`
    UPDATE \`TorneioJogador\` SET
      \`pontos\` = CASE \`id\` ${casos((l) => Prisma.sql`${l.pontos}`)} END,
      \`ordem\` = CASE \`id\` ${casos((l) => Prisma.sql`${l.posicao}`)} END,
      \`desempates\` = CASE \`id\` ${casos(
        (l) => Prisma.sql`CAST(${JSON.stringify(l.desempates)} AS JSON)`,
      )} END,
      \`ativo\` = CASE \`id\` ${casos((l) => Prisma.sql`${l.ativo}`)} END
    WHERE \`torneioId\` = ${torneioId}
      AND \`id\` IN (${Prisma.join(linhas.map((l) => l.jogadorId))})`;
}

export async function iniciarTorneio(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const torneio = await bloquearTorneioCriado(tx, id);
    if (!torneio.checkinLiberado) {
      throw new ErroDominio(
        'INICIAR_SEM_CHECKIN',
        'Libere o check-in antes de iniciar: só quem fizer check-in entra no emparceiramento.',
      );
    }
    // Só quem fez check-in joga; os demais ficam como ausentes.
    const inscritos = await tx.torneioJogador.findMany({
      where: { torneioId: id, ativo: true, checkinEm: { not: null } },
      include: { jogador: true },
      orderBy: [{ ratingInscricao: 'desc' }, { inscritoEm: 'asc' }],
    });
    if (inscritos.length < 2) {
      throw new ErroDominio(
        'POUCOS_JOGADORES',
        'São necessários ao menos 2 jogadores com check-in.',
      );
    }
    await tx.torneioJogador.updateMany({
      where: { torneioId: id, checkinEm: null },
      data: { ausente: true, ativo: false },
    });
    // A emparceiradora gulosa da biblioteca trava quando as rodadas se aproximam do total de jogadores.
    if (torneio.tipo === 'SUICO' && torneio.qtdeRodadas > inscritos.length - 2) {
      throw new ErroDominio(
        'RODADAS_DEMAIS',
        `Rodadas demais para ${inscritos.length} jogadores. Use pontos corridos ou reduza o número de rodadas.`,
      );
    }
    const motor = MotorTorneio.criar(
      { nome: torneio.nome, tipo: torneio.tipo, qtdeRodadas: torneio.qtdeRodadas },
      inscritos.map((i) => ({ id: i.id, nome: i.jogador.nome, rating: i.ratingInscricao })),
    );
    const partidas = motor.iniciar();
    const rodada = await tx.rodada.create({ data: { torneioId: id, numero: 1 } });
    await tx.partida.createMany({
      data: partidas.map((p) => ({
        rodadaId: rodada.id,
        brancasId: p.brancasId,
        negrasId: p.negrasId,
        resultado: p.resultado,
        idPartidaMotor: p.idPartidaMotor,
      })),
    });
    await tx.torneio.update({
      where: { id },
      data: {
        estadoPareamento: motor.exportar() as object,
        status: 'EM_ANDAMENTO',
        rodadaAtual: 1,
        inscricoesAbertas: false,
        versao: { increment: 1 },
      },
    });
    await atualizarClassificacao(tx, id, motor);
  }, OPCOES_TX);
}

// --- Torneio em andamento ---------------------------------------------------------------

type Torneio = Awaited<ReturnType<typeof bloquearTorneio>>;

/**
 * Executa `fn` numa transação sobre o motor de um torneio em andamento: trava o torneio,
 * carrega o motor, roda `fn` e grava o estado do motor e a classificação.
 */
async function comMotor<T>(
  torneioId: string,
  fn: (tx: Tx, motor: MotorTorneio, torneio: Torneio) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const torneio = await bloquearTorneio(tx, torneioId);
    if (torneio.status === 'CRIADO') {
      throw new ErroDominio('TORNEIO_NAO_INICIADO', 'O torneio ainda não foi iniciado.');
    }
    if (torneio.status === 'FINALIZADO') {
      throw new ErroDominio('TORNEIO_FINALIZADO', 'O torneio já foi finalizado.');
    }
    const motor = MotorTorneio.carregar(torneio.estadoPareamento as EstadoMotor);
    const r = await fn(tx, motor, torneio);
    await tx.torneio.update({
      where: { id: torneioId },
      data: { estadoPareamento: motor.exportar() as object, versao: { increment: 1 } },
    });
    await atualizarClassificacao(tx, torneioId, motor);
    return r;
  }, OPCOES_TX);
}

const esquemaResultado = z.enum(['1-0', '0-1', '1/2-1/2'], { error: 'Resultado inválido.' });

/** Grava no motor e no banco o resultado de uma partida da rodada atual (corrige se já houver). */
async function registrarResultado(
  tx: Tx,
  motor: MotorTorneio,
  partida: { id: string; idPartidaMotor: string; resultado: string | null },
  resultado: ResultadoPartida,
  wo: boolean,
): Promise<void> {
  if (partida.resultado !== null) motor.limparResultado(partida.idPartidaMotor);
  motor.lancarResultado(partida.idPartidaMotor, resultado);
  await tx.partida.update({ where: { id: partida.id }, data: { resultado, wo } });
}

export async function lancarResultado(
  partidaId: string,
  resultado: ResultadoPartida,
  opcoes: { wo?: boolean } = {},
): Promise<void> {
  const r = esquemaResultado.safeParse(resultado);
  if (!r.success) throw new ErroDominio('DADOS_INVALIDOS', r.error.issues[0].message);
  const wo = opcoes.wo === true;
  if (wo && resultado === '1/2-1/2') {
    throw new ErroDominio('WO_INVALIDO', 'W.O. exige vitória de um dos jogadores.');
  }
  const naoEncontrada = () => new ErroDominio('PARTIDA_NAO_ENCONTRADA', 'Partida não encontrada.');
  const alvo = await prisma.partida.findUnique({
    where: { id: partidaId },
    select: { rodada: { select: { torneioId: true } } },
  });
  if (!alvo) throw naoEncontrada();
  await comMotor(alvo.rodada.torneioId, async (tx, motor, torneio) => {
    const partida = await tx.partida.findUnique({
      where: { id: partidaId },
      include: { rodada: true, brancas: true, negras: true },
    });
    if (!partida) throw naoEncontrada();
    if (partida.negras === null || partida.resultado === 'bye') {
      throw new ErroDominio('PARTIDA_BYE', 'Partida de bye não recebe resultado.');
    }
    if (partida.rodada.numero !== torneio.rodadaAtual) {
      throw new ErroDominio('RODADA_ENCERRADA', 'Só é possível lançar resultados da rodada atual.');
    }
    if (!partida.brancas.ativo || !partida.negras.ativo) {
      throw new ErroDominio(
        'JOGADOR_RETIRADO',
        'Partida de jogador retirado não pode ter o resultado alterado.',
      );
    }
    await registrarResultado(tx, motor, partida, r.data, wo);
  });
}

export async function gerarProximaRodada(torneioId: string, rodadaEsperada: number): Promise<void> {
  await comMotor(torneioId, async (tx, motor, torneio) => {
    if (torneio.rodadaAtual !== rodadaEsperada) {
      throw new ErroDominio('RODADA_JA_GERADA', 'Esta rodada já foi gerada.');
    }
    const partidas = motor.proximaRodada();
    const numero = motor.rodadaAtual();
    const rodada = await tx.rodada.create({ data: { torneioId, numero } });
    await tx.partida.createMany({
      data: partidas.map((p) => ({
        rodadaId: rodada.id,
        brancasId: p.brancasId,
        negrasId: p.negrasId,
        resultado: p.resultado,
        idPartidaMotor: p.idPartidaMotor,
      })),
    });
    await tx.torneio.update({ where: { id: torneioId }, data: { rodadaAtual: numero } });
  });
}

/**
 * Encerra o torneio com a rodada atual completa. Não exige a última rodada: depois de um
 * `SEM_EMPARCEIRAMENTO` o torneio termina antes.
 */
export async function finalizarTorneio(torneioId: string): Promise<void> {
  await comMotor(torneioId, async (tx, motor) => {
    if (!motor.rodadaCompleta()) {
      throw new ErroDominio('RODADA_INCOMPLETA', 'Há partidas sem resultado.');
    }
    motor.finalizar();
    await tx.torneio.update({ where: { id: torneioId }, data: { status: 'FINALIZADO' } });
  });
}

/** Inscreve no suíço em andamento; o motor dá derrota nas rodadas já geradas. */
export async function incluirJogadorAtrasado(torneioId: string, jogadorId: string): Promise<void> {
  await comMotor(torneioId, async (tx, motor, torneio) => {
    if (torneio.tipo !== 'SUICO') {
      throw new ErroDominio(
        'ATRASADO_SO_SUICO',
        'Só é possível incluir jogador atrasado em torneio suíço.',
      );
    }
    // O atrasado só joga a partir da próxima rodada; na última ele não jogaria nenhuma.
    if (motor.ehUltimaRodada()) {
      throw new ErroDominio(
        'TORNEIO_NA_ULTIMA_RODADA',
        'O torneio já está na última rodada; não há rodada para o jogador atrasado.',
      );
    }
    const jogador = await tx.jogador.findUnique({ where: { id: jogadorId } });
    if (!jogador) throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
    const existente = await tx.torneioJogador.findUnique({
      where: { torneioId_jogadorId: { torneioId, jogadorId } },
    });
    if (existente && !existente.ausente) {
      throw new ErroDominio('JA_INSCRITO', 'Jogador já inscrito neste torneio.');
    }
    // Quem chega depois do início já conta com check-in. Um ausente que chega reaproveita a
    // inscrição (nunca esteve no motor, então entra como qualquer atrasado).
    const inscricao = existente
      ? await tx.torneioJogador.update({
          where: { id: existente.id },
          data: { ausente: false, ativo: true, checkinEm: new Date() },
        })
      : await tx.torneioJogador.create({
          data: {
            torneioId,
            jogadorId,
            ratingInscricao: jogador.rating ?? 0,
            checkinEm: new Date(),
          },
        });
    motor.incluirAtrasado({
      id: inscricao.id,
      nome: jogador.nome,
      rating: inscricao.ratingInscricao,
    });
  });
}

/**
 * Retira o jogador em definitivo. Se ele tem partida sem resultado na rodada atual, o
 * adversário vence por W.O. antes da retirada.
 */
export async function retirarJogador(torneioId: string, torneioJogadorId: string): Promise<void> {
  await comMotor(torneioId, async (tx, motor, torneio) => {
    const inscricao = await tx.torneioJogador.findFirst({
      where: { id: torneioJogadorId, torneioId },
    });
    if (!inscricao) throw new ErroDominio('INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
    if (!inscricao.ativo) {
      throw new ErroDominio('JOGADOR_RETIRADO', 'O jogador já foi retirado do torneio.');
    }
    const pendente = await tx.partida.findFirst({
      where: {
        rodada: { torneioId, numero: torneio.rodadaAtual },
        resultado: null,
        negrasId: { not: null },
        OR: [{ brancasId: torneioJogadorId }, { negrasId: torneioJogadorId }],
      },
    });
    if (pendente) {
      const resultado = pendente.brancasId === torneioJogadorId ? '0-1' : '1-0';
      await registrarResultado(tx, motor, pendente, resultado, true);
    }
    motor.retirar(torneioJogadorId);
    await tx.torneioJogador.update({ where: { id: torneioJogadorId }, data: { ativo: false } });
  });
}
