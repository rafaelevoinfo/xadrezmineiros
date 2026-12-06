import { Prisma, type Jogador } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';

export type UsuarioCriado = { id: string; name: string; email: string; emailVerified: boolean };

/** Tamanho de `Jogador.nome` (VARCHAR(191)); o MySQL conta code points, não unidades UTF-16. */
export const TAMANHO_MAXIMO_NOME = 191;

export function tamanhoNome(nome: string): number {
  return [...nome].length;
}

/** Nome do jogador a partir do nome da conta: aparado, no limite da coluna, nunca vazio. */
function nomeDeJogador(user: UsuarioCriado): string {
  const nome = [...user.name.trim()].slice(0, TAMANHO_MAXIMO_NOME).join('').trim();
  return nome || user.email.split('@')[0].slice(0, TAMANHO_MAXIMO_NOME);
}

function violaUnicidade(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

/**
 * Cria o jogador da conta. Se o e-mail for tomado por outro jogador entre a busca e a criação
 * (corrida com o admin), tenta de novo sem o e-mail; se outra chamada já criou o jogador desta
 * conta, devolve esse.
 */
async function criarJogador(user: UsuarioCriado, email: string | null): Promise<Jogador> {
  try {
    return await prisma.jogador.create({
      data: { nome: nomeDeJogador(user), email, usuarioId: user.id },
    });
  } catch (e) {
    if (!violaUnicidade(e)) throw e;
    const jaCriado = await prisma.jogador.findUnique({ where: { usuarioId: user.id } });
    if (jaCriado) return jaCriado;
    if (email === null) throw e;
    return criarJogador(user, null);
  }
}

/**
 * Hook `databaseHooks.user.create.after`: garante que todo usuário novo tenha um `Jogador`.
 *
 * - E-mail verificado pelo provedor (Google) e jogador sem conta com o mesmo e-mail → liga a
 *   conta a esse jogador.
 * - Caso contrário cria um jogador novo. Ele só recebe o e-mail se nenhum outro jogador o usa —
 *   um cadastro por e-mail/senha (não verificado) **nunca** se apropria de um jogador existente.
 */
export async function aoCriarUsuario(user: UsuarioCriado): Promise<void> {
  await vincularOuCriar(user);
}

async function vincularOuCriar(user: UsuarioCriado): Promise<Jogador> {
  const email = user.email.toLowerCase();
  const existente = await prisma.jogador.findUnique({ where: { email } });

  if (existente && existente.usuarioId === null && user.emailVerified) {
    // A condição `usuarioId: null` evita sobrescrever um vínculo feito em paralelo.
    const { count } = await prisma.jogador.updateMany({
      where: { id: existente.id, usuarioId: null },
      data: { usuarioId: user.id },
    });
    if (count === 1) return { ...existente, usuarioId: user.id };
  }

  return criarJogador(user, existente ? null : email);
}

/**
 * Autorreparo: devolve o jogador da conta, criando-o se faltar (ex.: o hook falhou ou o jogador
 * foi excluído). Nunca liga a um jogador existente — trata o e-mail como não verificado.
 */
export async function garantirJogador(user: UsuarioCriado): Promise<Jogador> {
  const atual = await prisma.jogador.findUnique({ where: { usuarioId: user.id } });
  if (atual) return atual;
  return vincularOuCriar({ ...user, emailVerified: false });
}
