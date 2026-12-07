/**
 * Prepara o banco de teste para o e2e (roda via `tsx` com DATABASE_URL = banco de teste):
 * limpa tudo e cria um torneio com inscrições abertas para o teste de inscrição.
 */
import { prisma } from '@/lib/db';
import { ID_TORNEIO_ABERTO } from './ambiente';
import { limparBanco } from '../suporte/limpar-banco';

async function main() {
  await limparBanco();
  await prisma.torneio.create({
    data: {
      id: ID_TORNEIO_ABERTO,
      nome: 'E2E Aberto',
      tipo: 'SUICO',
      qtdeRodadas: 3,
      ritmo: '10+0',
      dataInicio: new Date('2030-01-01T13:00:00Z'),
      inscricoesAbertas: true,
      local: 'Clube XV, Rua das Flores, 100 — Centro, Belo Horizonte',
      inscricao: 'Taxa de R$ 20 pelo Pix até a véspera.',
      regulamento:
        '# Regulamento\n\n- Celular **desligado** durante a partida.\n- Tolerância de 15 minutos.',
    },
  });
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
