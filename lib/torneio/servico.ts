import { z } from 'zod';
import { prisma, type Tx } from '@/lib/db';
import { ErroDominio } from '@/lib/erros';
import { MotorTorneio } from './motor';

export interface DadosTorneio {
  nome: string;
  descricao?: string | null;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  qtdeRodadas: number;
  ritmo: string;
  dataInicio: Date;
  inscricoesAbertas: boolean;
}

export const esquemaTorneio = z
  .object({
    nome: z.string().trim().min(1, 'Informe o nome do torneio.'),
    descricao: z.string().nullish(),
    tipo: z.enum(['SUICO', 'PONTOS_CORRIDOS'], { error: 'Tipo de torneio inválido.' }),
    qtdeRodadas: z
      .number({ error: 'Informe a quantidade de rodadas.' })
      .int('Quantidade de rodadas inválida.'),
    ritmo: z.string().trim().min(1, 'Informe o ritmo de jogo.'),
    dataInicio: z.date({ error: 'Informe a data de início.' }),
    inscricoesAbertas: z.boolean(),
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
    data: { ...v, descricao: v.descricao ?? null },
    select: { id: true },
  });
  return { id };
}

const CAMPOS_EDITAVEIS_APOS_INICIO = ['nome', 'descricao', 'inscricoesAbertas'];

function igual(a: unknown, b: unknown): boolean {
  return a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
}

export async function atualizarTorneio(id: string, d: Partial<DadosTorneio>): Promise<void> {
  await prisma.$transaction((tx) => atualizarNaTransacao(tx, id, d));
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
    tipo: atual.tipo,
    qtdeRodadas: atual.qtdeRodadas,
    ritmo: atual.ritmo,
    dataInicio: atual.dataInicio,
    inscricoesAbertas: atual.inscricoesAbertas,
    ...Object.fromEntries(campos),
  });
  if (atual.status !== 'CRIADO') {
    await tx.torneio.update({
      where: { id },
      data: {
        nome: mesclado.nome,
        descricao: mesclado.descricao ?? null,
        inscricoesAbertas: mesclado.inscricoesAbertas,
      },
    });
    return;
  }
  await tx.torneio.update({
    where: { id },
    data: { ...mesclado, descricao: mesclado.descricao ?? null },
  });
}

export async function excluirTorneio(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await bloquearTorneioCriado(tx, id);
    await tx.torneio.delete({ where: { id } });
  });
}

export async function inscreverJogador(
  torneioId: string,
  jogadorId: string,
  opcoes: { porAdmin: boolean },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const torneio = await bloquearTorneioCriado(tx, torneioId);
    if (!opcoes.porAdmin && !torneio.inscricoesAbertas) {
      throw new ErroDominio('INSCRICOES_FECHADAS', 'As inscrições deste torneio estão fechadas.');
    }
    const jogador = await tx.jogador.findUnique({ where: { id: jogadorId } });
    if (!jogador) throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
    if (!opcoes.porAdmin && jogador.sexo === null) {
      throw new ErroDominio('PERFIL_INCOMPLETO', 'Complete seu perfil antes de se inscrever.');
    }
    const existente = await tx.torneioJogador.findUnique({
      where: { torneioId_jogadorId: { torneioId, jogadorId } },
    });
    if (existente) throw new ErroDominio('JA_INSCRITO', 'Jogador já inscrito neste torneio.');
    await tx.torneioJogador.create({
      data: { torneioId, jogadorId, ratingInscricao: jogador.rating ?? 0 },
    });
  });
}

export async function cancelarInscricao(torneioId: string, jogadorId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await bloquearTorneioCriado(tx, torneioId);
    await tx.torneioJogador.deleteMany({ where: { torneioId, jogadorId } });
  });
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
  });
}

/** Grava pontos, ordem, desempates e ativo de cada `TorneioJogador` a partir do motor. */
export async function atualizarClassificacao(
  tx: Tx,
  torneioId: string,
  motor: MotorTorneio,
): Promise<void> {
  for (const l of motor.classificacao()) {
    await tx.torneioJogador.updateMany({
      where: { id: l.jogadorId, torneioId },
      data: { pontos: l.pontos, ordem: l.posicao, desempates: l.desempates, ativo: l.ativo },
    });
  }
}

export async function iniciarTorneio(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const torneio = await bloquearTorneioCriado(tx, id);
    const inscritos = await tx.torneioJogador.findMany({
      where: { torneioId: id, ativo: true },
      include: { jogador: true },
      orderBy: [{ ratingInscricao: 'desc' }, { inscritoEm: 'asc' }],
    });
    if (inscritos.length < 2) {
      throw new ErroDominio('POUCOS_JOGADORES', 'São necessários ao menos 2 inscritos.');
    }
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
      },
    });
    await atualizarClassificacao(tx, id, motor);
  });
}
