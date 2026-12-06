import { execSync } from 'node:child_process';
import { ADMIN, ADMIN2, ambienteE2E, SENHA } from './ambiente';

/**
 * Prepara `xadrez_test`: aplica as migrações, limpa os dados e cria os admins. Não usa
 * `prisma migrate reset` (o Prisma o recusa sob agente de IA). Roda em processos `tsx`
 * separados para o Prisma e o Better Auth já nascerem apontando para o banco de teste.
 */
export default function globalSetup() {
  const env = ambienteE2E();
  const rodar = (comando: string) => execSync(comando, { stdio: 'inherit', env });

  rodar('npx prisma migrate deploy');
  rodar('npx tsx tests/e2e/preparar-banco.ts');
  rodar(`npx tsx scripts/criar-admin.ts --email ${ADMIN} --senha ${SENHA} --nome "Admin E2E"`);
  rodar(`npx tsx scripts/criar-admin.ts --email ${ADMIN2} --senha ${SENHA} --nome "Admin Dois"`);
}
