import { prisma } from '@/lib/db';
import { ErroDominio } from '@/lib/erros';
import { paginar } from '@/lib/paginacao';

/** Listagem do admin, em páginas, por nome, com busca opcional por nome ou e-mail. */
export async function listarUsuarios(pagina = 1, termo = '') {
  const t = termo.trim();
  const where = t ? { OR: [{ name: { contains: t } }, { email: { contains: t } }] } : {};
  return paginar(
    pagina,
    () => prisma.user.count({ where }),
    (skip, take) =>
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          jogador: { select: { id: true, nome: true } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take,
      }),
  );
}

export async function definirPapel(usuarioId: string, papel: 'ADMIN' | 'USUARIO'): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Trava as linhas dos admins para serializar rebaixamentos concorrentes.
    await tx.$queryRaw`SELECT id FROM \`user\` WHERE role = 'ADMIN' FOR UPDATE`;
    const u = await tx.user.findUnique({ where: { id: usuarioId } });
    if (!u) throw new ErroDominio('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');
    if (u.role === 'ADMIN' && papel !== 'ADMIN') {
      const admins = await tx.user.count({ where: { role: 'ADMIN' } });
      if (admins <= 1) {
        throw new ErroDominio('ULTIMO_ADMIN', 'Não é possível remover o último administrador.');
      }
    }
    await tx.user.update({ where: { id: usuarioId }, data: { role: papel } });
  });
}

/**
 * Liga a conta a um jogador existente. Se a conta já tem jogador (criado no cadastro), ele é
 * fundido no destino: inscrições movidas, campos nulos do destino preenchidos, origem apagada.
 */
export async function vincularContaAJogador(
  usuarioId: string,
  jogadorDestinoId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const destino = await tx.jogador.findUnique({ where: { id: jogadorDestinoId } });
    if (!destino) throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
    if (destino.usuarioId === usuarioId) return;
    if (destino.usuarioId !== null) {
      throw new ErroDominio('JOGADOR_JA_VINCULADO', 'Este jogador já está vinculado a uma conta.');
    }

    const origem = await tx.jogador.findUnique({ where: { usuarioId } });
    if (origem) {
      const inscricoesOrigem = await tx.torneioJogador.findMany({
        where: { jogadorId: origem.id },
        select: { torneioId: true },
      });
      const conflito = await tx.torneioJogador.count({
        where: {
          jogadorId: destino.id,
          torneioId: { in: inscricoesOrigem.map((i) => i.torneioId) },
        },
      });
      if (conflito > 0) {
        throw new ErroDominio(
          'INSCRICAO_CONFLITANTE',
          'A conta e o jogador estão inscritos no mesmo torneio. Resolva a inscrição antes de vincular.',
        );
      }

      // Libera os campos únicos na origem antes de copiá-los para o destino.
      await tx.jogador.update({
        where: { id: origem.id },
        data: { email: null, cpf: null, usuarioId: null },
      });
      await tx.torneioJogador.updateMany({
        where: { jogadorId: origem.id },
        data: { jogadorId: destino.id },
      });
      await tx.jogador.delete({ where: { id: origem.id } });
      await tx.jogador.update({
        where: { id: destino.id },
        data: {
          email: destino.email ?? origem.email,
          cpf: destino.cpf ?? origem.cpf,
          rating: destino.rating ?? origem.rating,
          dataNascimento: destino.dataNascimento ?? origem.dataNascimento,
          sexo: destino.sexo ?? origem.sexo,
          cidade: destino.cidade ?? origem.cidade,
          usuarioId,
        },
      });
      return;
    }

    await tx.jogador.update({ where: { id: destino.id }, data: { usuarioId } });
  });
}
