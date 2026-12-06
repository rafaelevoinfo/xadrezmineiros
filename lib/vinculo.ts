import { prisma } from '@/lib/db';

export type UsuarioCriado = { id: string; name: string; email: string; emailVerified: boolean };

/**
 * Hook `databaseHooks.user.create.after`: garante que todo usuário novo tenha um `Jogador`.
 *
 * - E-mail verificado pelo provedor (Google) e jogador sem conta com o mesmo e-mail → liga a
 *   conta a esse jogador.
 * - Caso contrário cria um jogador novo. Ele só recebe o e-mail se nenhum outro jogador o usa —
 *   um cadastro por e-mail/senha (não verificado) **nunca** se apropria de um jogador existente.
 */
export async function aoCriarUsuario(user: UsuarioCriado): Promise<void> {
  const email = user.email.toLowerCase();
  await prisma.$transaction(async (tx) => {
    const existente = await tx.jogador.findUnique({ where: { email } });

    if (existente && existente.usuarioId === null && user.emailVerified) {
      // `updateMany` com a condição evita sobrescrever um vínculo feito em paralelo.
      const { count } = await tx.jogador.updateMany({
        where: { id: existente.id, usuarioId: null },
        data: { usuarioId: user.id },
      });
      if (count === 1) return;
    }

    await tx.jogador.create({
      data: { nome: user.name, email: existente ? null : email, usuarioId: user.id },
    });
  });
}
