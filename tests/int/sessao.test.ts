import { afterEach, describe, expect, it, vi } from 'vitest';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { exigirAdmin, obterSessao } from '@/lib/sessao';

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));

type Sessao = Awaited<ReturnType<typeof auth.api.getSession>>;

async function mockarSessao(role: 'ADMIN' | 'USUARIO') {
  const user = await prisma.user.create({
    data: { id: `s-${role}`, name: 'Zé', email: `ze-${role.toLowerCase()}@x.com`, role },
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

  it('obterSessao recria o jogador de um usuário que ficou sem jogador', async () => {
    const u = await mockarSessao('USUARIO');
    const antigo = await prisma.jogador.create({
      data: { nome: 'Zé', email: u.email, usuarioId: u.id },
    });
    await prisma.jogador.delete({ where: { id: antigo.id } });

    const s = await obterSessao();

    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(j).toMatchObject({ nome: 'Zé', email: u.email, sexo: null });
    expect(s?.jogador?.id).toBe(j.id);
  });

  it('a recriação nunca liga a um jogador existente com o mesmo e-mail', async () => {
    const u = await mockarSessao('ADMIN'); // mesmo com e-mail "verificado" não há vínculo
    await prisma.user.update({ where: { id: u.id }, data: { emailVerified: true } });
    const alheio = await prisma.jogador.create({ data: { nome: 'Outro', email: u.email } });

    const s = await obterSessao();

    expect(
      (await prisma.jogador.findUniqueOrThrow({ where: { id: alheio.id } })).usuarioId,
    ).toBeNull();
    expect(s?.jogador).toMatchObject({ nome: 'Zé', email: null, usuarioId: u.id });
    expect(await prisma.jogador.count()).toBe(2);
  });
});
