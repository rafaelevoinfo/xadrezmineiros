import { beforeEach } from 'vitest';

try {
  process.loadEnvFile();
} catch {
  // sem .env: usa o ambiente
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;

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

beforeEach(async () => {
  await limparBanco();
});
