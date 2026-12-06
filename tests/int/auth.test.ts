import type { GoogleProfile } from 'better-auth/social-providers';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { auth, criarAuth } from '@/lib/auth';
import { prisma } from '@/lib/db';

/** Instância com Google "falso": o id token é aceito e o perfil vem de `perfil`. */
function authComGoogle(perfil: {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}) {
  return criarAuth({
    clientId: 'teste',
    clientSecret: 'teste',
    verifyIdToken: async () => true,
    getUserInfo: async () => ({
      user: { name: perfil.name, email: perfil.email, emailVerified: perfil.emailVerified },
      // O Better Auth usa só `sub` (accountSubject do provedor Google) como id da conta.
      data: { sub: perfil.sub } as GoogleProfile,
    }),
  });
}

function entrarComGoogle(a: ReturnType<typeof authComGoogle>) {
  return a.api.signInSocial({ body: { provider: 'google', idToken: { token: 'token-falso' } } });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('cadastro por e-mail e senha', () => {
  it('cria usuário USUARIO e o jogador vinculado pelo hook', async () => {
    const r = await auth.api.signUpEmail({
      body: { email: 'eva@x.com', password: 'Senha123!', name: 'Eva' },
    });

    const u = await prisma.user.findUniqueOrThrow({ where: { id: r.user.id } });
    expect(u).toMatchObject({ role: 'USUARIO', emailVerified: false });
    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(j).toMatchObject({ nome: 'Eva', email: 'eva@x.com', sexo: null });
  });

  it('não aceita `role` vindo do cliente', async () => {
    // O Better Auth descarta o campo `input: false` em vez de rejeitar o cadastro.
    const r = await auth.api.signUpEmail({
      body: { email: 'mal@x.com', password: 'Senha123!', name: 'Mal', role: 'ADMIN' } as never,
    });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.user.id } })).role).toBe(
      'USUARIO',
    );
  });

  it('exige senha com pelo menos 8 caracteres', async () => {
    await expect(
      auth.api.signUpEmail({ body: { email: 'curta@x.com', password: '1234567', name: 'C' } }),
    ).rejects.toThrow();
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejeita nome com mais de 191 caracteres sem criar nada', async () => {
    await expect(
      auth.api.signUpEmail({
        body: { email: 'longo@x.com', password: 'Senha123!', name: 'a'.repeat(192) },
      }),
    ).rejects.toThrow(/no máximo 191 caracteres/);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.jogador.count()).toBe(0);
  });

  it('rejeita nome vazio sem criar nada', async () => {
    await expect(
      auth.api.signUpEmail({ body: { email: 'vazio@x.com', password: 'Senha123!', name: '   ' } }),
    ).rejects.toThrow(/Informe o nome/);
    expect(await prisma.user.count()).toBe(0);
  });

  it('aceita nome com exatamente 191 caracteres (emoji conta 1) e apara espaços', async () => {
    // MySQL VARCHAR(191) conta code points; em JS cada emoji tem length 2.
    const nome = 'A' + '😀'.repeat(190);
    const r = await auth.api.signUpEmail({
      body: { email: 'limite@x.com', password: 'Senha123!', name: `  ${nome}  ` },
    });
    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: r.user.id } });
    expect(j.nome).toBe(nome);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: r.user.id } })).name).toBe(nome);
  });
});

describe('Google', () => {
  it('conta nova com e-mail de jogador sem conta → liga ao jogador existente', async () => {
    const existente = await prisma.jogador.create({
      data: { nome: 'Gil', sexo: 'M', email: 'gil@x.com' },
    });

    const r = await entrarComGoogle(
      authComGoogle({ sub: 'g-gil', email: 'gil@x.com', name: 'Gil G', emailVerified: true }),
    );

    expect('user' in r && r.user.email).toBe('gil@x.com');
    const j = await prisma.jogador.findUniqueOrThrow({ where: { id: existente.id } });
    expect(j.usuarioId).not.toBeNull();
    expect(await prisma.jogador.count()).toBe(1);
  });

  it('não liga Google a usuário de e-mail/senha não verificado (pré-sequestro de conta)', async () => {
    // Atacante cadastra o e-mail da vítima com senha própria (e-mail não verificado).
    const atacante = await auth.api.signUpEmail({
      body: { email: 'vitima@x.com', password: 'SenhaDoAtacante1', name: 'Atacante' },
    });

    // Vítima entra com o Google, que verificou o e-mail.
    await expect(
      entrarComGoogle(
        authComGoogle({
          sub: 'g-vitima',
          email: 'vitima@x.com',
          name: 'Vítima',
          emailVerified: true,
        }),
      ),
    ).rejects.toThrow(/account not linked/);

    const contas = await prisma.account.findMany({ where: { userId: atacante.user.id } });
    expect(contas.map((c) => c.providerId)).toEqual(['credential']);
    expect(await prisma.account.count({ where: { providerId: 'google' } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: atacante.user.id } })).toBe(1); // só a do cadastro
  });

  it('não liga Google implicitamente nem a usuário existente com e-mail verificado', async () => {
    const r = await auth.api.signUpEmail({
      body: { email: 'hugo@x.com', password: 'Senha123!', name: 'Hugo' },
    });
    await prisma.user.update({ where: { id: r.user.id }, data: { emailVerified: true } });

    await expect(
      entrarComGoogle(
        authComGoogle({ sub: 'g-hugo', email: 'hugo@x.com', name: 'Hugo', emailVerified: true }),
      ),
    ).rejects.toThrow(/account not linked/);
    expect(await prisma.account.count({ where: { providerId: 'google' } })).toBe(0);
  });
});

describe('recuperação de senha', () => {
  it('envia o link por e-mail (console.info sem SMTP), sem vazar senha', async () => {
    await auth.api.signUpEmail({
      body: { email: 'rita@x.com', password: 'Senha123!', name: 'Rita' },
    });
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    await auth.api.requestPasswordReset({
      body: { email: 'rita@x.com', redirectTo: '/redefinir-senha' },
    });

    expect(info).toHaveBeenCalledTimes(1);
    const saida = info.mock.calls[0].join(' ');
    expect(saida).toContain('rita@x.com');
    expect(saida).toMatch(/\/reset-password\/[^\s"]+/);
    expect(saida).not.toContain('Senha123!');
  });
});
