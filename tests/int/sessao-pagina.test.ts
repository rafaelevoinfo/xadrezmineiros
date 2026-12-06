import { afterEach, describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { exigirAdminPagina } from '@/lib/sessao';

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

async function mockarSessao(role: 'ADMIN' | 'USUARIO') {
  const user = await prisma.user.create({
    data: { id: `p-${role}`, name: 'Zé', email: `p-${role.toLowerCase()}@x.com`, role },
  });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as never);
  return user;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('exigirAdminPagina', () => {
  it('sem login redireciona para /entrar com o caminho de volta', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    await expect(exigirAdminPagina('/admin/torneios/abc')).rejects.toThrow(
      'REDIRECT /entrar?voltar=%2Fadmin%2Ftorneios%2Fabc',
    );
  });

  it('usuário comum vai para a página inicial', async () => {
    await mockarSessao('USUARIO');
    await expect(exigirAdminPagina('/admin/torneios/novo')).rejects.toThrow('REDIRECT /');
  });

  it('admin passa e recebe a sessão', async () => {
    const u = await mockarSessao('ADMIN');
    const s = await exigirAdminPagina('/admin/torneios/novo');
    expect(s.usuario).toMatchObject({ id: u.id, papel: 'ADMIN' });
  });
});
