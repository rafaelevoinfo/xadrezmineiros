import { prisma } from '@/lib/db';

/**
 * Libera o check-in e marca presença de todos os inscritos: o comportamento de antes do
 * check-in, para os testes que não tratam dele. Ignora ids inválidos (testes de validação).
 */
export async function confirmarTodos(torneioId: unknown): Promise<void> {
  if (typeof torneioId !== 'string') return;
  await prisma.torneio.updateMany({ where: { id: torneioId }, data: { checkinLiberado: true } });
  await prisma.torneioJogador.updateMany({
    where: { torneioId, checkinEm: null },
    data: { checkinEm: new Date() },
  });
}
