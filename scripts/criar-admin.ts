/**
 * Cria (ou promove) um administrador.
 *
 *   npm run criar-admin -- --email admin@exemplo.com [--senha 'Segredo123' --nome 'Fulano']
 *
 * Se o usuário já existe, só muda o papel para ADMIN. Senão, exige `--senha`, cadastra pelo
 * Better Auth (o hook cria o jogador) e promove.
 */
import { parseArgs } from 'node:util';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

async function main(): Promise<string> {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      senha: { type: 'string' },
      nome: { type: 'string' },
    },
  });
  const email = values.email?.trim().toLowerCase();
  if (!email) throw new Error('Informe --email.');

  const existente = await prisma.user.findUnique({ where: { email } });
  if (existente) {
    await prisma.user.update({ where: { id: existente.id }, data: { role: 'ADMIN' } });
    return `usuário ${email} promovido a admin`;
  }

  if (!values.senha) throw new Error('Usuário não existe: informe --senha para criá-lo.');
  const { user } = await auth.api.signUpEmail({
    body: { email, password: values.senha, name: values.nome?.trim() || email.split('@')[0] },
  });
  await prisma.user.update({ where: { id: user.id }, data: { role: 'ADMIN' } });
  return `admin criado: ${email}`;
}

main()
  .then((msg) => console.info(msg))
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
