import { z } from 'zod';
import { Prisma, type Jogador } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { cpfValido, normalizarCpf } from '@/lib/cpf';
import { normalizarTelefone, telefoneValido } from '@/lib/telefone';
import { ErroDominio } from '@/lib/erros';
import { paginar, type Pagina } from '@/lib/paginacao';

export interface DadosJogador {
  nome: string;
  sexo: 'M' | 'F';
  email?: string | null;
  rating?: number | null;
  dataNascimento?: Date | null;
  cpf?: string | null;
  telefone?: string | null;
  cidade?: string | null;
}

export const AVISO_CADASTRO_EXISTENTE =
  'Encontramos um cadastro com seus dados. Procure o organizador para vincular seu histórico.';

/** Aceita `Date` ou "YYYY-MM-DD" e devolve meia-noite UTC (coluna `@db.Date`). */
const dataNascimento = z
  .union([z.date(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)], {
    error: (iss) =>
      iss.input == null ? 'Informe a data de nascimento.' : 'Data de nascimento inválida.',
  })
  .transform((v, ctx) => {
    const [y, m, d] =
      typeof v === 'string'
        ? v.split('-').map(Number)
        : [v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate()];
    const data = new Date(Date.UTC(y, m - 1, d));
    if (Number.isNaN(data.getTime()) || data.getUTCMonth() !== m - 1 || data.getUTCDate() !== d) {
      ctx.addIssue({ code: 'custom', message: 'Data de nascimento inválida.' });
      return z.NEVER;
    }
    if (data.getTime() > Date.now()) {
      ctx.addIssue({ code: 'custom', message: 'A data de nascimento não pode ser futura.' });
      return z.NEVER;
    }
    return data;
  });

const vazioParaNulo = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

const campos = {
  nome: z
    .string({ error: 'Informe o nome.' })
    .trim()
    .min(1, 'Informe o nome.')
    .refine((s) => [...s].length <= 191, 'O nome deve ter no máximo 191 caracteres.'),
  sexo: z.enum(['M', 'F'], { error: 'Informe o sexo.' }),
  email: z.preprocess(
    vazioParaNulo,
    z
      .string()
      .trim()
      .toLowerCase()
      .max(191, 'O e-mail deve ter no máximo 191 caracteres.')
      .pipe(z.email('E-mail inválido.'))
      .nullish(),
  ),
  rating: z.preprocess(
    vazioParaNulo,
    z
      .number({ error: 'Rating inválido.' })
      .int('Rating inválido.')
      .min(0, 'O rating deve estar entre 0 e 4000.')
      .max(4000, 'O rating deve estar entre 0 e 4000.')
      .nullish(),
  ),
  // Obrigatória (as categorias por idade dependem dela).
  dataNascimento: z.preprocess(vazioParaNulo, dataNascimento),
  cpf: z.preprocess(
    vazioParaNulo,
    z.string().refine(cpfValido, 'CPF inválido.').transform(normalizarCpf).nullish(),
  ),
  telefone: z.preprocess(
    vazioParaNulo,
    z
      .string()
      .refine(telefoneValido, 'Telefone inválido: informe o DDD e o número.')
      .transform(normalizarTelefone)
      .nullish(),
  ),
  cidade: z.preprocess(
    vazioParaNulo,
    z.string().trim().max(100, 'A cidade está longa demais (máx. 100 caracteres).').nullish(),
  ),
};

const objetoJogador = z.object(campos);

export const esquemaJogador = objetoJogador as unknown as z.ZodType<DadosJogador>;

function validar<T>(esquema: z.ZodType<T>, d: unknown): T {
  const r = esquema.safeParse(d);
  if (!r.success) throw new ErroDominio('DADOS_INVALIDOS', r.error.issues[0].message);
  return r.data;
}

/**
 * Campo (e-mail/CPF) que violou a unicidade, a partir do erro P2002 do Prisma. Usa só metadados
 * estruturados (nunca `e.message`, que embute os dados enviados e cita todos os campos): com o
 * adaptador MariaDB o índice vem em `meta.driverAdapterError.cause.constraint.index`
 * (ex.: `Jogador_email_key`); em outros drivers, em `meta.target`.
 */
export function campoDuplicado(e: unknown): 'email' | 'cpf' | null {
  if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== 'P2002') return null;
  const meta = (e.meta ?? {}) as {
    target?: unknown;
    driverAdapterError?: { cause?: { constraint?: { index?: unknown; fields?: unknown } } };
  };
  const restricao = meta.driverAdapterError?.cause?.constraint;
  const alvo = [meta.target, restricao?.index, restricao?.fields].flat().map(String).join(' ');
  if (/cpf/i.test(alvo)) return 'cpf';
  if (/email/i.test(alvo)) return 'email';
  return null;
}

/** Converte P2002 de e-mail/CPF em `ErroDominio`; outros erros passam. */
export function mapearDuplicidade(e: unknown): never {
  const campo = campoDuplicado(e);
  if (campo === 'cpf') throw new ErroDominio('CPF_EM_USO', 'Já existe um jogador com este CPF.');
  if (campo === 'email') {
    throw new ErroDominio('EMAIL_EM_USO', 'Já existe um jogador com este e-mail.');
  }
  throw e;
}

async function verificarDuplicidade(
  d: { email?: string | null; cpf?: string | null },
  ignorarId?: string,
) {
  const naoEste = ignorarId ? { id: { not: ignorarId } } : {};
  if (d.cpf && (await prisma.jogador.findFirst({ where: { cpf: d.cpf, ...naoEste } }))) {
    throw new ErroDominio('CPF_EM_USO', 'Já existe um jogador com este CPF.');
  }
  if (d.email && (await prisma.jogador.findFirst({ where: { email: d.email, ...naoEste } }))) {
    throw new ErroDominio('EMAIL_EM_USO', 'Já existe um jogador com este e-mail.');
  }
}

export async function criarJogador(d: DadosJogador): Promise<{ id: string }> {
  const v = validar(esquemaJogador, d);
  await verificarDuplicidade(v);
  try {
    const { id } = await prisma.jogador.create({
      data: {
        nome: v.nome,
        sexo: v.sexo,
        email: v.email ?? null,
        rating: v.rating ?? null,
        dataNascimento: v.dataNascimento ?? null,
        cpf: v.cpf ?? null,
        telefone: v.telefone ?? null,
        cidade: v.cidade ?? null,
      },
      select: { id: true },
    });
    return { id };
  } catch (e) {
    return mapearDuplicidade(e);
  }
}

export async function atualizarJogador(id: string, d: Partial<DadosJogador>): Promise<void> {
  const v = validar(objetoJogador.partial() as unknown as z.ZodType<Partial<DadosJogador>>, d);
  if (!(await prisma.jogador.findUnique({ where: { id }, select: { id: true } }))) {
    throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
  }
  await verificarDuplicidade(v, id);
  // Só os campos presentes em `d` são alterados; `undefined` vira "não mexe" no Prisma.
  try {
    await prisma.jogador.update({
      where: { id },
      data: {
        nome: v.nome,
        sexo: v.sexo,
        email: v.email,
        rating: v.rating,
        dataNascimento: v.dataNascimento,
        cpf: v.cpf,
        telefone: v.telefone,
        cidade: v.cidade,
      },
    });
  } catch (e) {
    mapearDuplicidade(e);
  }
}

export async function excluirJogador(id: string): Promise<void> {
  const inscricoes = await prisma.torneioJogador.count({ where: { jogadorId: id } });
  if (inscricoes > 0) {
    throw new ErroDominio(
      'JOGADOR_COM_INSCRICOES',
      'O jogador tem inscrições em torneios e não pode ser excluído.',
    );
  }
  try {
    await prisma.jogador.delete({ where: { id } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025') {
        throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
      }
      if (e.code === 'P2003') {
        throw new ErroDominio(
          'JOGADOR_COM_INSCRICOES',
          'O jogador tem inscrições em torneios e não pode ser excluído.',
        );
      }
    }
    throw e;
  }
}

/**
 * Nome ou e-mail contendo o termo; a collation utf8mb4_unicode_ci das tabelas (definida na
 * migration) ignora acento e caixa.
 */
/** Listagem do admin, em páginas, com busca opcional por nome ou e-mail. */
export async function listarJogadores(termo: string, pagina: number): Promise<Pagina<Jogador>> {
  const t = termo.trim();
  const where = t ? { OR: [{ nome: { contains: t } }, { email: { contains: t } }] } : {};
  return paginar(
    pagina,
    () => prisma.jogador.count({ where }),
    (skip, take) =>
      prisma.jogador.findMany({ where, orderBy: [{ nome: 'asc' }, { id: 'asc' }], skip, take }),
  );
}

export async function buscarJogadores(
  termo: string,
  opcoes: { semConta?: boolean } = {},
): Promise<Jogador[]> {
  const t = termo.trim();
  return prisma.jogador.findMany({
    where: {
      ...(t ? { OR: [{ nome: { contains: t } }, { email: { contains: t } }] } : {}),
      ...(opcoes.semConta ? { usuarioId: null } : {}),
    },
    orderBy: { nome: 'asc' },
    take: 50,
  });
}

/**
 * Grava no jogador da conta os dados do cadastro / "completar perfil" / "meu perfil", e o nome
 * também no `User` (na mesma transação). CPF ou e-mail de outro jogador são omitidos e geram
 * aviso (o organizador faz o vínculo do histórico).
 */
export async function completarCadastroConta(
  usuarioId: string,
  d: DadosJogador,
): Promise<{ aviso?: string }> {
  const v = validar(esquemaJogador, d);
  const jogador = await prisma.jogador.findUnique({ where: { usuarioId } });
  if (!jogador) throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador da conta não encontrado.');

  let { email, cpf } = v;
  let aviso: string | undefined;
  const outro = (campo: 'email' | 'cpf', valor: string) =>
    prisma.jogador.findFirst({ where: { [campo]: valor, id: { not: jogador.id } } });

  if (cpf && (await outro('cpf', cpf))) {
    cpf = undefined;
    aviso = AVISO_CADASTRO_EXISTENTE;
  }
  if (email && (await outro('email', email))) {
    email = undefined;
    aviso = AVISO_CADASTRO_EXISTENTE;
  }

  const gravar = () =>
    prisma.$transaction([
      prisma.jogador.update({
        where: { id: jogador.id },
        data: {
          nome: v.nome,
          sexo: v.sexo,
          email,
          cpf,
          rating: v.rating,
          dataNascimento: v.dataNascimento,
          telefone: v.telefone,
          cidade: v.cidade,
        },
      }),
      prisma.user.update({ where: { id: usuarioId }, data: { name: v.nome } }),
    ]);

  try {
    await gravar();
  } catch (e) {
    // Corrida: outro jogador tomou o e-mail/CPF depois da checagem. Omite o campo e tenta de novo.
    const campo = campoDuplicado(e);
    if (!campo) throw e;
    if (campo === 'cpf') cpf = undefined;
    else email = undefined;
    aviso = AVISO_CADASTRO_EXISTENTE;
    try {
      await gravar();
    } catch (e2) {
      const outroCampo = campoDuplicado(e2);
      if (!outroCampo) throw e2;
      if (outroCampo === 'cpf') cpf = undefined;
      else email = undefined;
      await gravar();
    }
  }
  return aviso ? { aviso } : {};
}
