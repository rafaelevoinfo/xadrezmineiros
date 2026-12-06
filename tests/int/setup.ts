import { beforeEach } from 'vitest';
import { limparBanco } from '../suporte/limpar-banco';

try {
  process.loadEnvFile();
} catch {
  // sem .env: usa o ambiente
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;

beforeEach(async () => {
  await limparBanco();
});
