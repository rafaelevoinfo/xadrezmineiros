import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarConta, salvarPerfil } from '@/app/actions/conta';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import * as jogadores from '@/lib/jogadores';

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

function formulario(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

const VALIDO = {
  nome: 'Ana Souza',
  sexo: 'F',
  email: 'ana@x.com',
  senha: 'Senha123!',
  rating: '1500',
  dataNascimento: '1990-05-20',
  cpf: '',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('criarConta', () => {
  it('cria a conta e grava os dados do jogador', async () => {
    const r = await criarConta(formulario(VALIDO));
    expect(r).toEqual({ ok: true, dados: {} });

    const u = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@x.com' } });
    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } });
    expect(j).toMatchObject({ nome: 'Ana Souza', sexo: 'F', rating: 1500, email: 'ana@x.com' });
    expect(j.dataNascimento?.toISOString()).toBe('1990-05-20T00:00:00.000Z');
  });

  it.each([
    [{ sexo: '' }, 'Informe o sexo.'],
    [{ nome: '  ' }, 'Informe o nome.'],
    [{ senha: '1234567' }, 'A senha deve ter pelo menos 8 caracteres.'],
    [{ email: 'nao-e-email' }, 'E-mail inválido.'],
    [{ rating: 'abc' }, 'Rating inválido.'],
    [{ cpf: '111.111.111-11' }, 'CPF inválido.'],
  ])('valida %j antes de criar a conta', async (troca, mensagem) => {
    const r = await criarConta(formulario({ ...VALIDO, ...troca }));
    expect(r).toEqual({ ok: false, erro: mensagem, codigo: 'DADOS_INVALIDOS' });
    expect(await prisma.user.count()).toBe(0);
  });

  it('e-mail já cadastrado vira mensagem em português', async () => {
    await criarConta(formulario(VALIDO));
    const r = await criarConta(formulario({ ...VALIDO, nome: 'Outra' }));
    expect(r).toMatchObject({
      ok: false,
      codigo: 'ERRO_CADASTRO',
      erro: 'Já existe uma conta com este e-mail. Entre ou recupere a senha.',
    });
  });

  it('CPF de outro jogador gera aviso e a conta é criada sem o CPF', async () => {
    await prisma.jogador.create({ data: { nome: 'Antigo', cpf: '52998224725' } });
    const r = await criarConta(formulario({ ...VALIDO, cpf: '529.982.247-25' }));
    expect(r).toEqual({ ok: true, dados: { aviso: jogadores.AVISO_CADASTRO_EXISTENTE } });
    const u = await prisma.user.findUniqueOrThrow({ where: { email: 'ana@x.com' } });
    expect((await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: u.id } })).cpf).toBe(null);
  });

  it('se a conta foi criada mas os dados falharam, devolve CADASTRO_INCOMPLETO', async () => {
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(jogadores, 'completarCadastroConta').mockRejectedValue(new Error('banco caiu'));
    const r = await criarConta(formulario(VALIDO));
    expect(r).toMatchObject({ ok: false, codigo: 'CADASTRO_INCOMPLETO' });
    expect(r.ok === false && r.erro).toContain('Complete seu perfil');
    expect(await prisma.user.count()).toBe(1);
    expect(erro).toHaveBeenCalled();
  });
});

describe('salvarPerfil', () => {
  it('atualiza os dados do jogador da sessão sem mexer no e-mail', async () => {
    const { user } = await auth.api.signUpEmail({
      body: { email: 'bia@x.com', password: 'Senha123!', name: 'Bia' },
    });
    vi.spyOn(auth.api, 'getSession').mockResolvedValue({
      user: { ...user, role: 'USUARIO' },
      session: { id: 's', userId: user.id },
    } as never);

    const r = await salvarPerfil(
      formulario({ nome: 'Beatriz', sexo: 'F', rating: '', dataNascimento: '1995-03-10', cpf: '' }),
    );
    expect(r).toEqual({ ok: true, dados: {} });
    const j = await prisma.jogador.findUniqueOrThrow({ where: { usuarioId: user.id } });
    expect(j).toMatchObject({ nome: 'Beatriz', sexo: 'F', email: 'bia@x.com', rating: null });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).name).toBe('Beatriz');
  });

  it('sem sessão redireciona para /entrar', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    await expect(salvarPerfil(formulario({ nome: 'X', sexo: 'M' }))).rejects.toThrow(
      'REDIRECT /entrar',
    );
  });
});
