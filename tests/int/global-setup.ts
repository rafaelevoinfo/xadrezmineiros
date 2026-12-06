import { execSync } from 'node:child_process';

export default function setup() {
  try {
    process.loadEnvFile();
  } catch {
    // sem .env: usa o ambiente
  }
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('DATABASE_URL_TEST não definida');
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}
