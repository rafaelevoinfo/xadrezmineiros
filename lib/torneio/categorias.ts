import { Prisma } from '@/generated/prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { ErroDominio } from '@/lib/erros';
import { cumpreRegra } from './regra-categoria';

export interface DadosCategoria {
  nome: string;
  idadeMin: number | null;
  idadeMax: number | null;
  sexo: 'M' | 'F' | null;
}

const idade = z
  .number({ error: 'Idade inválida.' })
  .int('A idade deve ser um número inteiro.')
  .min(0, 'Idade inválida.')
  .max(120, 'Idade inválida.')
  .nullable();

const esquemaCategoria = z
  .object({
    nome: z
      .string()
      .trim()
      .min(1, 'Informe o nome da categoria.')
      .max(60, 'Nome da categoria longo demais (até 60 caracteres).'),
    idadeMin: idade,
    idadeMax: idade,
    sexo: z.enum(['M', 'F'], { error: 'Sexo inválido.' }).nullable(),
  })
  .refine((d) => d.idadeMin === null || d.idadeMax === null || d.idadeMin <= d.idadeMax, {
    message: 'A idade mínima não pode passar da máxima.',
  });

function validar(d: DadosCategoria): DadosCategoria {
  const r = esquemaCategoria.safeParse(d);
  if (!r.success) throw new ErroDominio('DADOS_INVALIDOS', r.error.issues[0].message);
  return r.data;
}

function nomeRepetido(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ErroDominio('CATEGORIA_DUPLICADA', 'Já existe uma categoria com esse nome.');
  }
  throw e;
}

async function torneioDaCategoria(categoriaId: string): Promise<string> {
  const c = await prisma.categoria.findUnique({
    where: { id: categoriaId },
    select: { torneioId: true },
  });
  if (!c) throw new ErroDominio('CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');
  return c.torneioId;
}

export async function criarCategoria(torneioId: string, dados: DadosCategoria): Promise<string> {
  const d = validar(dados);
  const existe = await prisma.torneio.count({ where: { id: torneioId } });
  if (!existe) throw new ErroDominio('TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
  try {
    const c = await prisma.categoria.create({ data: { torneioId, ...d }, select: { id: true } });
    return c.id;
  } catch (e) {
    nomeRepetido(e);
  }
}

/** Muda nome e regra. Os ajustes manuais continuam valendo. Devolve o id do torneio. */
export async function atualizarCategoria(
  categoriaId: string,
  dados: DadosCategoria,
): Promise<string> {
  const d = validar(dados);
  const torneioId = await torneioDaCategoria(categoriaId);
  try {
    await prisma.categoria.update({ where: { id: categoriaId }, data: d });
  } catch (e) {
    nomeRepetido(e);
  }
  return torneioId;
}

/** Devolve o id do torneio. */
export async function excluirCategoria(categoriaId: string): Promise<string> {
  const torneioId = await torneioDaCategoria(categoriaId);
  await prisma.categoria.delete({ where: { id: categoriaId } });
  return torneioId;
}

/**
 * Põe (`membro` true) ou tira o inscrito da categoria. Se o pedido coincide com a regra, o
 * ajuste manual é apagado (volta ao automático); senão é gravado. Devolve o id do torneio.
 */
export async function definirMembroCategoria(
  categoriaId: string,
  torneioJogadorId: string,
  membro: boolean,
): Promise<string> {
  const c = await prisma.categoria.findUnique({
    where: { id: categoriaId },
    select: {
      torneioId: true,
      idadeMin: true,
      idadeMax: true,
      sexo: true,
      torneio: { select: { dataInicio: true } },
    },
  });
  if (!c) throw new ErroDominio('CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');
  const tj = await prisma.torneioJogador.findUnique({
    where: { id: torneioJogadorId },
    select: { torneioId: true, jogador: { select: { sexo: true, dataNascimento: true } } },
  });
  if (!tj || tj.torneioId !== c.torneioId) {
    throw new ErroDominio('INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  }
  const automatico = cumpreRegra(c, tj.jogador, c.torneio.dataInicio);
  const chave = { categoriaId_torneioJogadorId: { categoriaId, torneioJogadorId } };
  if (membro === automatico) {
    await prisma.categoriaAjuste.deleteMany({ where: { categoriaId, torneioJogadorId } });
  } else {
    await prisma.categoriaAjuste.upsert({
      where: chave,
      create: { categoriaId, torneioJogadorId, incluir: membro },
      update: { incluir: membro },
    });
  }
  return c.torneioId;
}
