import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // sem arquivo .env: usa as variáveis já definidas no ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
