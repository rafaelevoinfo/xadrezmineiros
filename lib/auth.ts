import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import type { GoogleOptions } from 'better-auth/social-providers';
import { prisma } from '@/lib/db';
import { enviarEmail } from '@/lib/email';
import { aoCriarUsuario } from '@/lib/vinculo';

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

/** Se o login com Google está configurado; a UI só mostra o botão quando `true`. */
export const googleHabilitado = Boolean(googleClientId && googleClientSecret);

function escaparHtml(texto: string): string {
  return texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

/**
 * Monta a instância do Better Auth. O Google entra só quando `google` é informado; exportado
 * para os testes poderem injetar um provedor falso.
 */
export function criarAuth(google?: GoogleOptions) {
  return betterAuth({
    database: prismaAdapter(prisma, { provider: 'mysql' }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        await enviarEmail({
          para: user.email,
          assunto: 'Redefinição de senha — XadrezMineiros',
          html:
            `<p>Olá, ${escaparHtml(user.name)}.</p>` +
            `<p>Recebemos um pedido para redefinir a sua senha. Para criar uma nova, acesse:</p>` +
            `<p><a href="${escaparHtml(url)}">${escaparHtml(url)}</a></p>` +
            `<p>O link expira em 1 hora. Se você não fez esse pedido, ignore este e-mail.</p>`,
        });
      },
    },
    socialProviders: google ? { google } : {},
    account: {
      accountLinking: {
        enabled: true,
        // Segurança: um login Google NUNCA é ligado sozinho a um usuário já existente com o
        // mesmo e-mail. Sem isso, alguém poderia cadastrar e-mail/senha com o e-mail da vítima
        // (sem verificação) e herdar o acesso quando a vítima entrasse com o Google. O login é
        // recusado com o erro `account_not_linked`; o vínculo só por `linkSocial` já logado.
        disableImplicitLinking: true,
      },
    },
    user: {
      additionalFields: {
        role: {
          type: ['ADMIN', 'USUARIO'],
          required: false,
          defaultValue: 'USUARIO',
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          async after(user) {
            await aoCriarUsuario(user);
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export const auth = criarAuth(
  googleHabilitado ? { clientId: googleClientId!, clientSecret: googleClientSecret! } : undefined,
);

export type Auth = typeof auth;
