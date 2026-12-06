import { afterEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/lib/db';
import { aoCriarUsuario } from '@/lib/vinculo';

let contador = 0;

afterEach(() => {
  vi.restoreAllMocks();
});

/** Cria só a linha `user` (sem disparar o hook) para testar `aoCriarUsuario` isoladamente. */
async function novoUsuario(email: string, emailVerified: boolean, name = 'Fulano') {
  return prisma.user.create({
    data: { id: `u${++contador}-${Date.now()}`, name, email, emailVerified },
  });
}

describe('aoCriarUsuario', () => {
  it('Google (emailVerified=true) com e-mail de jogador sem conta → liga ao existente', async () => {
    const existente = await prisma.jogador.create({
      data: { nome: 'Ana Antiga', sexo: 'F', email: 'ana@x.com' },
    });
    const u = await novoUsuario('ana@x.com', true, 'Ana Google');

    await aoCriarUsuario(u);

    const jogadores = await prisma.jogador.findMany();
    expect(jogadores).toHaveLength(1);
    expect(jogadores[0]).toMatchObject({
      id: existente.id,
      usuarioId: u.id,
      nome: 'Ana Antiga',
      sexo: 'F',
      email: 'ana@x.com',
    });
  });

  it('e-mail/senha (emailVerified=false) com e-mail já usado → cria jogador novo sem e-mail', async () => {
    const existente = await prisma.jogador.create({
      data: { nome: 'Bia', sexo: 'F', email: 'bia@x.com' },
    });
    const u = await novoUsuario('bia@x.com', false, 'Impostor');

    await aoCriarUsuario(u);

    expect(
      (await prisma.jogador.findUniqueOrThrow({ where: { id: existente.id } })).usuarioId,
    ).toBeNull();
    const novo = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(novo.id).not.toBe(existente.id);
    expect(novo).toMatchObject({ nome: 'Impostor', email: null, sexo: null });
    expect(await prisma.jogador.count()).toBe(2);
  });

  it('e-mail novo → cria jogador com nome e email, sexo null', async () => {
    const u = await novoUsuario('carlos@x.com', false, 'Carlos');

    await aoCriarUsuario(u);

    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(j).toMatchObject({ nome: 'Carlos', email: 'carlos@x.com', sexo: null });
    expect(await prisma.jogador.count()).toBe(1);
  });

  it('Google com e-mail de jogador que já tem conta → cria jogador novo sem e-mail', async () => {
    const dono = await novoUsuario('outro@x.com', true, 'Dono');
    const existente = await prisma.jogador.create({
      data: { nome: 'Davi', sexo: 'M', email: 'davi@x.com', usuarioId: dono.id },
    });
    const u = await novoUsuario('davi@x.com', true, 'Davi Google');

    await aoCriarUsuario(u);

    expect(
      (await prisma.jogador.findUniqueOrThrow({ where: { id: existente.id } })).usuarioId,
    ).toBe(dono.id);
    const novo = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(novo).toMatchObject({ nome: 'Davi Google', email: null, sexo: null });
  });

  it('corrida: outro jogador ganha o e-mail entre a busca e a criação → cria sem e-mail', async () => {
    const u = await novoUsuario('eli@x.com', false, 'Eli');
    // Simula o admin cadastrando um jogador com o mesmo e-mail logo depois da busca.
    const buscar = prisma.jogador.findUnique.bind(prisma.jogador);
    vi.spyOn(prisma.jogador, 'findUnique').mockImplementationOnce((async (
      args: Parameters<typeof buscar>[0],
    ) => {
      const r = await buscar(args);
      await prisma.jogador.create({ data: { nome: 'Eli Admin', sexo: 'M', email: 'eli@x.com' } });
      return r;
    }) as never);

    await aoCriarUsuario(u);

    const novo = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(novo).toMatchObject({ nome: 'Eli', email: null });
    expect(await prisma.jogador.count()).toBe(2);
  });
});
