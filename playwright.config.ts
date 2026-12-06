import { defineConfig, devices } from '@playwright/test';
import { ambienteE2E, URL_BASE } from './tests/e2e/ambiente';

// O e2e e os testes de integração usam o mesmo banco (`xadrez_test`): rode um de cada vez.
export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/e2e/global-setup.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL_BASE,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // O webServer sobe ANTES do globalSetup: migra primeiro (banco novo não tem tabelas) e usa uma
    // rota que não consulta o banco como sinal de pronto.
    // `next start` avisa que `output: 'standalone'` não o suporta; funciona no e2e. Em produção
    // (Docker), rode `.next/standalone/server.js` com `public/` e `.next/static/` copiados.
    command: 'npx prisma migrate deploy && npm run build && npm start',
    url: `${URL_BASE}/entrar`,
    env: ambienteE2E() as Record<string, string>,
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
