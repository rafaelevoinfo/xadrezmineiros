import { loadEnvFile } from 'node:process';

export const PORTA = 3100;
export const URL_BASE = `http://localhost:${PORTA}`;
export const SENHA = 'Senha123!';
export const ADMIN = 'admin@e2e.local';
export const ADMIN2 = 'admin2@e2e.local';
export const ID_TORNEIO_ABERTO = 'e2e-aberto';

/** Variáveis do servidor e2e: banco de teste e a URL/origem confiável do Better Auth na porta 3100. */
export function ambienteE2E(): NodeJS.ProcessEnv {
  try {
    loadEnvFile();
  } catch {
    // sem .env: usa o ambiente
  }
  return {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL_TEST ?? 'mysql://root:xadrez@localhost:3307/xadrez_test',
    BETTER_AUTH_URL: URL_BASE,
    BETTER_AUTH_SECRET: 'segredo-somente-para-testes-e2e-0123456789',
    // Sem SMTP e sem Google: nada sai da máquina e o botão do Google não aparece.
    SMTP_HOST: '',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    PORT: String(PORTA),
  };
}
