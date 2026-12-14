import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import { definirPapel, listarUsuarios, vincularContaAJogador } from '@/lib/usuarios';

async function codigoDoErro(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? 'OUTRO';
  }
  return undefined;
}

async function novoUsuario(id: string, role: 'ADMIN' | 'USUARIO' = 'USUARIO') {
  return prisma.user.create({
    data: { id, name: id, email: `${id}@x.com`, emailVerified: true, role },
  });
}

async function novoTorneio(nome: string) {
  return prisma.torneio.create({
    data: { nome, tipo: 'SUICO', qtdeRodadas: 2, ritmo: '10+0', dataInicio: new Date() },
  });
}

describe('listarUsuarios / definirPapel', () => {
  it('lista usuários com o jogador vinculado', async () => {
    await novoUsuario('ana');
    await prisma.jogador.create({ data: { nome: 'Ana', usuarioId: 'ana' } });
    const r = await listarUsuarios();
    expect(r).toMatchObject({ total: 1, pagina: 1, totalPaginas: 1 });
    expect(r.itens[0]).toMatchObject({ id: 'ana', role: 'USUARIO', jogador: { nome: 'Ana' } });
  });

  it('pagina de 20 em 20, por nome; página além da última mostra a última', async () => {
    for (let i = 0; i < 45; i++) await novoUsuario(`u${String(i).padStart(2, '0')}`);
    const p1 = await listarUsuarios(1);
    expect(p1).toMatchObject({ total: 45, pagina: 1, totalPaginas: 3 });
    expect(p1.itens).toHaveLength(20);
    const p2 = await listarUsuarios(2);
    const p3 = await listarUsuarios(3);
    expect(p3.itens).toHaveLength(5);
    const ids = new Set([...p1.itens, ...p2.itens, ...p3.itens].map((u) => u.id));
    expect(ids.size).toBe(45);
    expect((await listarUsuarios(99)).pagina).toBe(3);
  });

  it('busca por nome ou e-mail, sem diferenciar caixa', async () => {
    await prisma.user.create({
      data: { id: 'x1', name: 'Beatriz Lima', email: 'bia@x.com', emailVerified: true },
    });
    await prisma.user.create({
      data: { id: 'x2', name: 'Carlos', email: 'carlos.lima@y.com', emailVerified: true },
    });
    await novoUsuario('outro');
    const nomes = async (t: string) =>
      (await listarUsuarios(1, t)).itens.map((u) => u.name).sort();
    expect(await nomes('LIMA')).toEqual(['Beatriz Lima', 'Carlos']);
    expect(await nomes('bia@')).toEqual(['Beatriz Lima']);
    expect(await listarUsuarios(1, 'nada')).toMatchObject({ itens: [], total: 0 });
  });

  it('promove e rebaixa admins', async () => {
    await novoUsuario('a', 'ADMIN');
    await novoUsuario('b');
    await definirPapel('b', 'ADMIN');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'b' } })).role).toBe('ADMIN');
    await definirPapel('a', 'USUARIO');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'a' } })).role).toBe('USUARIO');
  });

  it('definirPapel recusa remover o último admin', async () => {
    await novoUsuario('a', 'ADMIN');
    await novoUsuario('b');
    expect(await codigoDoErro(definirPapel('a', 'USUARIO'))).toBe('ULTIMO_ADMIN');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'a' } })).role).toBe('ADMIN');
  });

  it('rebaixamentos simultâneos de dois admins deixam pelo menos um', async () => {
    await novoUsuario('a', 'ADMIN');
    await novoUsuario('b', 'ADMIN');
    await Promise.all([
      codigoDoErro(definirPapel('a', 'USUARIO')),
      codigoDoErro(definirPapel('b', 'USUARIO')),
    ]);
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });

  it('usuário inexistente lança USUARIO_NAO_ENCONTRADO', async () => {
    expect(await codigoDoErro(definirPapel('x', 'ADMIN'))).toBe('USUARIO_NAO_ENCONTRADO');
  });
});

describe('vincularContaAJogador', () => {
  it('funde o jogador da conta no destino', async () => {
    await novoUsuario('u1');
    const origem = await prisma.jogador.create({
      data: {
        nome: 'Conta',
        usuarioId: 'u1',
        email: 'u1@x.com',
        cpf: '52998224725',
        rating: 1300,
        sexo: 'F',
        dataNascimento: new Date('1990-05-20T00:00:00Z'),
      },
    });
    const destino = await prisma.jogador.create({ data: { nome: 'Histórico', rating: null } });
    const tA = await novoTorneio('A');
    const tB = await novoTorneio('B');
    await prisma.torneioJogador.create({ data: { torneioId: tA.id, jogadorId: origem.id } });
    await prisma.torneioJogador.create({ data: { torneioId: tB.id, jogadorId: destino.id } });

    await vincularContaAJogador('u1', destino.id);

    expect(await prisma.jogador.findUnique({ where: { id: origem.id } })).toBeNull();
    const d = await prisma.jogador.findUniqueOrThrow({
      where: { id: destino.id },
      include: { inscricoes: true },
    });
    expect(d).toMatchObject({
      nome: 'Histórico',
      usuarioId: 'u1',
      email: 'u1@x.com',
      cpf: '52998224725',
      rating: 1300,
      sexo: 'F',
    });
    expect(d.dataNascimento?.toISOString()).toBe('1990-05-20T00:00:00.000Z');
    expect(d.inscricoes.map((i) => i.torneioId).sort()).toEqual([tA.id, tB.id].sort());
  });

  it('não sobrescreve campos já preenchidos no destino', async () => {
    await novoUsuario('u1');
    await prisma.jogador.create({
      data: { nome: 'C', usuarioId: 'u1', rating: 1300, email: 'c@x.com' },
    });
    const destino = await prisma.jogador.create({
      data: { nome: 'D', rating: 800, email: 'd@x.com' },
    });
    await vincularContaAJogador('u1', destino.id);
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id: destino.id } })).toMatchObject({
      rating: 800,
      email: 'd@x.com',
      usuarioId: 'u1',
    });
  });

  it('vincular com inscrição dos dois no mesmo torneio lança INSCRICAO_CONFLITANTE', async () => {
    await novoUsuario('u1');
    const origem = await prisma.jogador.create({ data: { nome: 'C', usuarioId: 'u1' } });
    const destino = await prisma.jogador.create({ data: { nome: 'D' } });
    const t = await novoTorneio('A');
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: origem.id } });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: destino.id } });

    expect(await codigoDoErro(vincularContaAJogador('u1', destino.id))).toBe(
      'INSCRICAO_CONFLITANTE',
    );
    expect((await prisma.jogador.findUniqueOrThrow({ where: { id: origem.id } })).usuarioId).toBe(
      'u1',
    );
    expect(
      (await prisma.jogador.findUniqueOrThrow({ where: { id: destino.id } })).usuarioId,
    ).toBeNull();
    expect(await prisma.torneioJogador.count()).toBe(2);
  });

  it('vincular a destino que já tem conta lança JOGADOR_JA_VINCULADO', async () => {
    await novoUsuario('u1');
    await novoUsuario('u2');
    await prisma.jogador.create({ data: { nome: 'C', usuarioId: 'u1' } });
    const destino = await prisma.jogador.create({ data: { nome: 'D', usuarioId: 'u2' } });
    expect(await codigoDoErro(vincularContaAJogador('u1', destino.id))).toBe(
      'JOGADOR_JA_VINCULADO',
    );
    expect(await prisma.jogador.count()).toBe(2);
  });

  it('usuário sem jogador é ligado direto ao destino', async () => {
    await novoUsuario('u1');
    const destino = await prisma.jogador.create({ data: { nome: 'D' } });
    await vincularContaAJogador('u1', destino.id);
    expect(
      (await prisma.jogador.findUniqueOrThrow({ where: { id: destino.id } })).usuarioId,
    ).toBe('u1');
  });
});
