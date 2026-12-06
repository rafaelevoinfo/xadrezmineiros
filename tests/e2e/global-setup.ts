import { execFileSync, execSync } from 'node:child_process';
import { ADMIN, ADMIN2, ambienteE2E, SENHA } from './ambiente';

/**
 * Prepara `xadrez_test`: aplica as migrações, limpa os dados e cria os admins. Não usa
 * `prisma migrate reset` (o Prisma o recusa sob agente de IA). Roda em processos `tsx`
 * separados para o Prisma e o Better Auth já nascerem apontando para o banco de teste.
 */
export default function globalSetup() {
  const env = ambienteE2E();
  const tsx = (...args: string[]) =>
    // Sem shell: a senha e o nome vão como argumentos, sem interpretação do shell.
    execFileSync(process.execPath, ['--import', 'tsx', ...args], { stdio: 'inherit', env });

  execSync('npx prisma migrate deploy', { stdio: 'inherit', env });
  tsx('tests/e2e/preparar-banco.ts');
  tsx('scripts/criar-admin.ts', '--email', ADMIN, '--senha', SENHA, '--nome', 'Admin E2E');
  tsx('scripts/criar-admin.ts', '--email', ADMIN2, '--senha', SENHA, '--nome', 'Admin Dois');
}
