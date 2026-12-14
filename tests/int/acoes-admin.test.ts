import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as acoes from '@/app/actions/admin';
import {
  buscarJogadoresSemContaAcao,
  definirPapelAcao,
  enviarRedefinicaoSenhaAcao,
  excluirJogadorAcao,
  salvarJogadorAcao,
  vincularContaAcao,
} from '@/app/actions/admin';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';

vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

async function logar(role: 'ADMIN' | 'USUARIO', id = `u-${role}`) {
  const user = await prisma.user.create({
    data: { id, name: 'Org', email: `${id.toLowerCase()}@x.com`, role },
  });
  await prisma.jogador.create({ data: { nome: 'Org', usuarioId: user.id } });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as never);
  return user;
}

function form(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe('salvarJogadorAcao', () => {
  it('cria com CPF formatado e e-mail em caixa alta', async () => {
    await logar('ADMIN');
    const r = await salvarJogadorAcao(
      null,
      form({
        nome: 'Ana',
        sexo: 'F',
        email: 'ANA@X.com',
        cpf: '529.982.247-25',
        dataNascimento: '2000-01-15',
        rating: '1500',
      }),
    );
    expect(r.ok).toBe(true);
    const j = await prisma.jogador.findFirstOrThrow({ where: { nome: 'Ana' } });
    expect(j).toMatchObject({ email: 'ana@x.com', cpf: '52998224725', rating: 1500 });
    expect(j.dataNascimento?.toISOString()).toBe('2000-01-15T00:00:00.000Z');
    expect(revalidatePath).toHaveBeenCalledWith('/admin/jogadores');
  });

  it('edita (CPF sem pontuação) e limpa campos vazios', async () => {
    await logar('ADMIN');
    const { id } = await prisma.jogador.create({
      data: { nome: 'Bia', sexo: 'F', email: 'bia@x.com', rating: 1000 },
    });
    const r = await salvarJogadorAcao(
      id,
      form({
        nome: 'Bia Nova',
        sexo: 'F',
        dataNascimento: '2000-01-01',
        email: '',
        cpf: '52998224725',
        rating: '',
      }),
    );
    expect(r.ok).toBe(true);
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id } })).toMatchObject({
      nome: 'Bia Nova',
      email: null,
      rating: null,
      cpf: '52998224725',
    });
  });

  it('recusa CPF/e-mail duplicado e dados inválidos', async () => {
    await logar('ADMIN');
    await prisma.jogador.create({
      data: { nome: 'X', sexo: 'M', email: 'x@x.com', cpf: '52998224725' },
    });
    expect(
      await salvarJogadorAcao(
        null,
        form({ nome: 'Y', sexo: 'M', dataNascimento: '2000-01-01', cpf: '529.982.247-25' }),
      ),
    ).toMatchObject({ ok: false, codigo: 'CPF_EM_USO' });
    expect(
      await salvarJogadorAcao(
        null,
        form({ nome: 'Y', sexo: 'M', dataNascimento: '2000-01-01', email: 'x@x.com' }),
      ),
    ).toMatchObject({ ok: false, codigo: 'EMAIL_EM_USO' });
    expect(
      await salvarJogadorAcao(null, form({ nome: '', sexo: 'M', dataNascimento: '2000-01-01' })),
    ).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
    });
  });
});

describe('excluirJogadorAcao', () => {
  it('exclui; com inscrições devolve JOGADOR_COM_INSCRICOES', async () => {
    await logar('ADMIN');
    const livre = await prisma.jogador.create({ data: { nome: 'Livre', sexo: 'M' } });
    const preso = await prisma.jogador.create({ data: { nome: 'Preso', sexo: 'M' } });
    const t = await prisma.torneio.create({
      data: { nome: 'T', tipo: 'SUICO', qtdeRodadas: 2, ritmo: '10+0', dataInicio: new Date() },
    });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: preso.id } });
    expect((await excluirJogadorAcao(livre.id)).ok).toBe(true);
    expect(await prisma.jogador.findUnique({ where: { id: livre.id } })).toBeNull();
    expect(await excluirJogadorAcao(preso.id)).toMatchObject({
      ok: false,
      codigo: 'JOGADOR_COM_INSCRICOES',
    });
  });
});

describe('definirPapelAcao', () => {
  it('promove e rebaixa outro usuário', async () => {
    await logar('ADMIN');
    await prisma.user.create({ data: { id: 'ou', name: 'O', email: 'o@x.com' } });
    expect(await definirPapelAcao('ou', 'ADMIN')).toMatchObject({
      ok: true,
      dados: { propria: false },
    });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: 'ou' } })).role).toBe('ADMIN');
    expect((await definirPapelAcao('ou', 'USUARIO')).ok).toBe(true);
  });

  it('o último admin não se rebaixa', async () => {
    const eu = await logar('ADMIN');
    expect(await definirPapelAcao(eu.id, 'USUARIO')).toMatchObject({
      ok: false,
      codigo: 'ULTIMO_ADMIN',
    });
  });

  it('com outro admin, rebaixar a si mesmo é permitido e sinaliza propria', async () => {
    const eu = await logar('ADMIN');
    await prisma.user.create({ data: { id: 'a2', name: 'A2', email: 'a2@x.com', role: 'ADMIN' } });
    expect(await definirPapelAcao(eu.id, 'USUARIO')).toMatchObject({
      ok: true,
      dados: { propria: true },
    });
  });

  it('papel inválido é recusado', async () => {
    await logar('ADMIN');
    expect(await definirPapelAcao('u-ADMIN', 'ROOT' as never)).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
    });
  });
});

describe('vincularContaAcao / busca sem conta', () => {
  it('funde a conta no jogador antigo e transfere as inscrições', async () => {
    await logar('ADMIN');
    const conta = await prisma.user.create({ data: { id: 'c1', name: 'C', email: 'c@x.com' } });
    const atual = await prisma.jogador.create({ data: { nome: 'C', usuarioId: conta.id } });
    const antigo = await prisma.jogador.create({ data: { nome: 'Antigo', sexo: 'M' } });
    const t = await prisma.torneio.create({
      data: { nome: 'T', tipo: 'SUICO', qtdeRodadas: 2, ritmo: '10+0', dataInicio: new Date() },
    });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: atual.id } });

    expect((await vincularContaAcao(conta.id, antigo.id)).ok).toBe(true);
    expect(await prisma.jogador.findUnique({ where: { id: atual.id } })).toBeNull();
    expect((await prisma.jogador.findUniqueOrThrow({ where: { id: antigo.id } })).usuarioId).toBe(
      conta.id,
    );
    expect(await prisma.torneioJogador.count({ where: { jogadorId: antigo.id } })).toBe(1);
  });

  it('devolve INSCRICAO_CONFLITANTE e JOGADOR_JA_VINCULADO', async () => {
    await logar('ADMIN');
    const conta = await prisma.user.create({ data: { id: 'c1', name: 'C', email: 'c@x.com' } });
    const atual = await prisma.jogador.create({ data: { nome: 'C', usuarioId: conta.id } });
    const antigo = await prisma.jogador.create({ data: { nome: 'Antigo', sexo: 'M' } });
    const t = await prisma.torneio.create({
      data: { nome: 'T', tipo: 'SUICO', qtdeRodadas: 2, ritmo: '10+0', dataInicio: new Date() },
    });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: atual.id } });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: antigo.id } });
    expect(await vincularContaAcao(conta.id, antigo.id)).toMatchObject({
      ok: false,
      codigo: 'INSCRICAO_CONFLITANTE',
    });
    const outra = await prisma.user.findFirstOrThrow({ where: { id: 'u-ADMIN' } });
    expect(
      await vincularContaAcao(
        conta.id,
        (await prisma.jogador.findFirstOrThrow({ where: { usuarioId: outra.id } })).id,
      ),
    ).toMatchObject({ ok: false, codigo: 'JOGADOR_JA_VINCULADO' });
  });

  it('a busca lista só jogadores sem conta', async () => {
    await logar('ADMIN');
    await prisma.jogador.create({ data: { nome: 'Org Livre', sexo: 'M' } });
    const r = await buscarJogadoresSemContaAcao('org');
    expect(r.ok && r.dados.map((j) => j.nome)).toEqual(['Org Livre']);
  });
});

describe('enviarRedefinicaoSenhaAcao', () => {
  it('pede a redefinição pelo e-mail do usuário, sem devolver link', async () => {
    await logar('ADMIN');
    await prisma.user.create({ data: { id: 'ou', name: 'O', email: 'o@x.com' } });
    const espiao = vi
      .spyOn(auth.api, 'requestPasswordReset')
      .mockResolvedValue({ status: true } as never);
    const r = await enviarRedefinicaoSenhaAcao('ou');
    expect(r).toEqual({ ok: true, dados: undefined });
    expect(espiao).toHaveBeenCalledWith({
      body: { email: 'o@x.com', redirectTo: '/redefinir-senha' },
    });
  });

  it('usuário inexistente devolve USUARIO_NAO_ENCONTRADO', async () => {
    await logar('ADMIN');
    expect(await enviarRedefinicaoSenhaAcao('nada')).toMatchObject({
      ok: false,
      codigo: 'USUARIO_NAO_ENCONTRADO',
    });
  });
});

describe('autorização', () => {
  const chamadas: Record<string, () => Promise<unknown>> = {
    salvarJogadorAcao: () =>
      salvarJogadorAcao(null, form({ nome: 'Intruso', sexo: 'M', dataNascimento: '2000-01-01' })),
    excluirJogadorAcao: () => excluirJogadorAcao('alvo'),
    definirPapelAcao: () => definirPapelAcao('u-USUARIO', 'ADMIN'),
    vincularContaAcao: () => vincularContaAcao('u-USUARIO', 'alvo'),
    enviarRedefinicaoSenhaAcao: () => enviarRedefinicaoSenhaAcao('u-USUARIO'),
    buscarJogadoresSemContaAcao: () => buscarJogadoresSemContaAcao(''),
  };

  it('a lista cobre todas as actions exportadas', () => {
    expect(Object.keys(chamadas).sort()).toEqual(Object.keys(acoes).sort());
  });

  it.each(Object.keys(chamadas))('%s devolve NAO_AUTORIZADO para não admin', async (nome) => {
    await logar('USUARIO');
    await prisma.jogador.create({ data: { id: 'alvo', nome: 'Alvo', sexo: 'M' } });
    const espiao = vi.spyOn(auth.api, 'requestPasswordReset');
    const antes = await retrato();
    vi.mocked(revalidatePath).mockClear();

    const r = await chamadas[nome]();

    expect(r).toMatchObject({ ok: false, codigo: 'NAO_AUTORIZADO' });
    expect(await retrato()).toEqual(antes);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(espiao).not.toHaveBeenCalled();
  });

  it('sem sessão também devolve NAO_AUTORIZADO', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    expect(await excluirJogadorAcao('x')).toMatchObject({ ok: false, codigo: 'NAO_AUTORIZADO' });
  });
});

async function retrato() {
  return {
    usuarios: await prisma.user.findMany({ orderBy: { id: 'asc' } }),
    jogadores: await prisma.jogador.findMany({ orderBy: { id: 'asc' } }),
    inscricoes: await prisma.torneioJogador.findMany({ orderBy: { id: 'asc' } }),
  };
}
