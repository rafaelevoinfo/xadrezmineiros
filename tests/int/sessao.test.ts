import { afterEach, describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { exigirAdmin, obterSessao } from '@/lib/sessao';

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

type Sessao = Awaited<ReturnType<typeof auth.api.getSession>>;

async function mockarSessao(role: 'ADMIN' | 'USUARIO') {
  const user = await prisma.user.create({
    data: { id: `s-${role}`, name: 'Zé', email: `ze-${role}@x.com`, role },
  });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as unknown as Sessao);
  return user;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('sessão', () => {
  it('exigirAdmin lança NAO_AUTORIZADO para USUARIO', async () => {
    await mockarSessao('USUARIO');
    await expect(exigirAdmin()).rejects.toMatchObject({
      name: 'ErroDominio',
      codigo: 'NAO_AUTORIZADO',
    });
  });

  it('exigirAdmin passa para ADMIN', async () => {
    const u = await mockarSessao('ADMIN');
    const s = await exigirAdmin();
    expect(s.usuario).toMatchObject({ id: u.id, papel: 'ADMIN' });
  });

  it('exigirAdmin lança NAO_AUTORIZADO sem sessão', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    await expect(exigirAdmin()).rejects.toMatchObject({ codigo: 'NAO_AUTORIZADO' });
  });

  it('obterSessao traz o jogador vinculado', async () => {
    const u = await mockarSessao('USUARIO');
    const j = await prisma.jogador.create({ data: { nome: 'Zé', usuarioId: u.id } });
    const s = await obterSessao();
    expect(s).toMatchObject({
      usuario: { id: u.id, nome: 'Zé', email: u.email, papel: 'USUARIO' },
      jogador: { id: j.id },
    });
  });
});
