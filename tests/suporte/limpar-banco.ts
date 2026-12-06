/**
 * Apaga todos os dados (na ordem das chaves estrangeiras). Compartilhado pelos testes de
 * integração e pelo e2e. Nunca use `prisma migrate reset` aqui: o Prisma o recusa sob agente de IA.
 * O `import` é dinâmico para o chamador definir `DATABASE_URL` antes de abrir a conexão.
 */
export async function limparBanco(): Promise<void> {
  const { prisma } = await import('@/lib/db');
  await prisma.partida.deleteMany();
  await prisma.rodada.deleteMany();
  await prisma.torneioJogador.deleteMany();
  await prisma.torneio.deleteMany();
  await prisma.jogador.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}
