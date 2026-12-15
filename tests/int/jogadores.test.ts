import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  atualizarJogador,
  buscarJogadores,
  completarCadastroConta,
  criarJogador,
  excluirJogador,
  listarJogadores,
} from '@/lib/jogadores';

const NASC = new Date('2000-01-01');

const CPF_A = '52998224725';
const CPF_B = '11144477735';

async function codigoDoErro(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return (e as { codigo?: string }).codigo ?? 'OUTRO';
  }
  return undefined;
}

describe('criarJogador', () => {
  it('normaliza e grava os dados', async () => {
    const { id } = await criarJogador({
      nome: '  Ana  ',
      sexo: 'F',
      email: '  ANA@X.com ',
      cpf: '529.982.247-25',
      rating: 1500,
      dataNascimento: '2000-01-15' as unknown as Date,
    });
    const j = await prisma.jogador.findUniqueOrThrow({ where: { id } });
    expect(j).toMatchObject({ nome: 'Ana', email: 'ana@x.com', cpf: CPF_A, rating: 1500 });
    expect(j.dataNascimento?.toISOString()).toBe('2000-01-15T00:00:00.000Z');
  });

  it('CPF inválido é recusado', async () => {
    const p = criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC, cpf: '111.111.111-11' });
    await expect(p).rejects.toMatchObject({ codigo: 'DADOS_INVALIDOS', message: 'CPF inválido.' });
    expect(await prisma.jogador.count()).toBe(0);
  });

  it('recusa rating fora do limite, nome longo e data futura', async () => {
    expect(
      await codigoDoErro(
        criarJogador({ nome: 'A', sexo: 'M', dataNascimento: NASC, rating: 4001 }),
      ),
    ).toBe('DADOS_INVALIDOS');
    expect(
      await codigoDoErro(criarJogador({ nome: 'A'.repeat(192), sexo: 'M', dataNascimento: NASC })),
    ).toBe('DADOS_INVALIDOS');
    expect(
      await codigoDoErro(
        criarJogador({ nome: 'A', sexo: 'M', dataNascimento: new Date('2999-01-01') }),
      ),
    ).toBe('DADOS_INVALIDOS');
  });

  it('CPF duplicado lança CPF_EM_USO', async () => {
    await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC, cpf: CPF_A });
    expect(
      await codigoDoErro(
        criarJogador({ nome: 'Bia', sexo: 'F', dataNascimento: NASC, cpf: CPF_A }),
      ),
    ).toBe('CPF_EM_USO');
  });

  it('e-mail duplicado lança EMAIL_EM_USO', async () => {
    await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC, email: 'a@x.com' });
    expect(
      await codigoDoErro(
        criarJogador({ nome: 'Bia', sexo: 'F', dataNascimento: NASC, email: 'A@x.com' }),
      ),
    ).toBe('EMAIL_EM_USO');
  });

  it('corrida: duplicidade que passa pela checagem é mapeada do P2002', async () => {
    const resultados = await Promise.all(
      [1, 2, 3].map((i) =>
        codigoDoErro(criarJogador({ nome: `J${i}`, sexo: 'M', dataNascimento: NASC, cpf: CPF_B })),
      ),
    );
    expect(resultados.filter((c) => c === 'CPF_EM_USO')).toHaveLength(2);
    expect(await prisma.jogador.count()).toBe(1);
  });

  it('corrida: e-mail duplicado com CPFs diferentes é EMAIL_EM_USO, não CPF_EM_USO', async () => {
    const cpfs = [CPF_A, CPF_B, '39053344705'];
    const resultados = await Promise.all(
      cpfs.map((cpf, i) =>
        codigoDoErro(
          criarJogador({
            nome: `J${i}`,
            sexo: 'M',
            dataNascimento: NASC,
            email: 'mesmo@x.com',
            cpf,
          }),
        ),
      ),
    );
    expect(resultados.filter((c) => c === 'EMAIL_EM_USO')).toHaveLength(2);
    expect(resultados.filter((c) => c === 'CPF_EM_USO')).toHaveLength(0);
    expect(await prisma.jogador.count()).toBe(1);
  });
});

describe('atualizarJogador', () => {
  it('atualiza só os campos informados e recusa duplicidade com outro jogador', async () => {
    const a = await criarJogador({
      nome: 'Ana',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: CPF_A,
      rating: 1000,
    });
    await criarJogador({
      nome: 'Bia',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: CPF_B,
      email: 'b@x.com',
    });
    await atualizarJogador(a.id, { rating: 1200 });
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({
      nome: 'Ana',
      cpf: CPF_A,
      rating: 1200,
    });
    expect(await codigoDoErro(atualizarJogador(a.id, { cpf: CPF_B }))).toBe('CPF_EM_USO');
    expect(await codigoDoErro(atualizarJogador(a.id, { email: 'b@x.com' }))).toBe('EMAIL_EM_USO');
  });

  it('atualizar o próprio CPF não conflita; jogador inexistente lança erro', async () => {
    const a = await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC, cpf: CPF_A });
    await atualizarJogador(a.id, { cpf: CPF_A, nome: 'Ana Maria' });
    expect((await prisma.jogador.findUniqueOrThrow({ where: { id: a.id } })).nome).toBe(
      'Ana Maria',
    );
    expect(await codigoDoErro(atualizarJogador('nao-existe', { nome: 'X' }))).toBe(
      'JOGADOR_NAO_ENCONTRADO',
    );
  });
});

describe('excluirJogador', () => {
  it('exclui jogador sem inscrições', async () => {
    const a = await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC });
    await excluirJogador(a.id);
    expect(await prisma.jogador.count()).toBe(0);
  });

  it('excluir jogador com inscrição lança JOGADOR_COM_INSCRICOES', async () => {
    const a = await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC });
    const t = await prisma.torneio.create({
      data: { nome: 'T', tipo: 'SUICO', qtdeRodadas: 2, ritmo: '10+0', dataInicio: new Date() },
    });
    await prisma.torneioJogador.create({ data: { torneioId: t.id, jogadorId: a.id } });
    expect(await codigoDoErro(excluirJogador(a.id))).toBe('JOGADOR_COM_INSCRICOES');
    expect(await prisma.jogador.count()).toBe(1);
  });
});

describe('listarJogadores', () => {
  it('pagina de 20 em 20 e filtra pela busca', async () => {
    await prisma.jogador.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        nome: `Zeta ${String(i).padStart(2, '0')}`,
        sexo: 'M' as const,
      })),
    });
    await criarJogador({ nome: 'Ana', sexo: 'F', dataNascimento: NASC });
    const p1 = await listarJogadores('', 1);
    expect(p1).toMatchObject({ total: 26, pagina: 1, totalPaginas: 2 });
    expect(p1.itens[0].nome).toBe('Ana');
    expect(p1.itens).toHaveLength(20);
    const p2 = await listarJogadores('', 2);
    // Página 1: Ana e Zeta 00–18; página 2: o resto.
    expect(p2.itens.map((j) => j.nome)).toEqual(
      ['19', '20', '21', '22', '23', '24'].map((n) => `Zeta ${n}`),
    );
    expect(await listarJogadores('ana', 1)).toMatchObject({ total: 1, totalPaginas: 1 });
    expect(await listarJogadores('nada', 1)).toMatchObject({ itens: [], total: 0, pagina: 1 });
  });
});

describe('buscarJogadores', () => {
  it('ignora acento e caixa, busca por nome ou e-mail e limita a 50', async () => {
    await criarJogador({ nome: 'João Silva', sexo: 'M', dataNascimento: NASC });
    await criarJogador({ nome: 'Maria', sexo: 'F', dataNascimento: NASC, email: 'joao.pai@x.com' });
    await criarJogador({ nome: 'Pedro', sexo: 'M', dataNascimento: NASC });
    const r = await buscarJogadores('JOAO');
    expect(r.map((j) => j.nome).sort()).toEqual(['João Silva', 'Maria']);

    await prisma.jogador.createMany({
      data: Array.from({ length: 60 }, (_, i) => ({ nome: `Zeta ${i}`, sexo: 'M' as const })),
    });
    expect(await buscarJogadores('zeta')).toHaveLength(50);
  });

  it('semConta lista só jogadores sem usuário vinculado', async () => {
    await prisma.user.create({
      data: { id: 'uc', name: 'Com', email: 'com@x.com', emailVerified: true },
    });
    await prisma.jogador.create({ data: { nome: 'Zé Com Conta', usuarioId: 'uc' } });
    await criarJogador({ nome: 'Zé Sem Conta', sexo: 'M', dataNascimento: NASC });
    expect((await buscarJogadores('zé')).map((j) => j.nome).sort()).toEqual([
      'Zé Com Conta',
      'Zé Sem Conta',
    ]);
    expect((await buscarJogadores('zé', { semConta: true })).map((j) => j.nome)).toEqual([
      'Zé Sem Conta',
    ]);
  });
});

describe('completarCadastroConta', () => {
  async function contaComJogador() {
    const u = await prisma.user.create({
      data: { id: 'u1', name: 'Eva', email: 'eva@x.com', emailVerified: false },
    });
    const j = await prisma.jogador.create({ data: { nome: 'Eva', usuarioId: u.id } });
    return { u, j };
  }

  it('grava os dados no jogador da conta', async () => {
    const { u, j } = await contaComJogador();
    const r = await completarCadastroConta(u.id, {
      nome: 'Eva Souza',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: CPF_A,
      rating: 900,
      telefone: '(64) 99911-7835',
      cidade: '  Rio Verde - GO ',
    });
    expect(r).toEqual({});
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({
      nome: 'Eva Souza',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: CPF_A,
      rating: 900,
      telefone: '64999117835',
      cidade: 'Rio Verde - GO',
      usuarioId: u.id,
    });
  });

  it('cidade é opcional: vazia vira null; longa demais é recusada', async () => {
    const { u, j } = await contaComJogador();
    await completarCadastroConta(u.id, {
      nome: 'Eva',
      sexo: 'F',
      dataNascimento: NASC,
      cidade: ' ',
    });
    expect((await prisma.jogador.findUniqueOrThrow({ where: { id: j.id } })).cidade).toBeNull();
    expect(
      await codigoDoErro(
        completarCadastroConta(u.id, {
          nome: 'Eva',
          sexo: 'F',
          dataNascimento: NASC,
          cidade: 'x'.repeat(101),
        }),
      ),
    ).toBe('DADOS_INVALIDOS');
  });

  it('recusa telefone inválido', async () => {
    const { u } = await contaComJogador();
    expect(
      await codigoDoErro(
        completarCadastroConta(u.id, {
          nome: 'Eva',
          sexo: 'F',
          dataNascimento: NASC,
          telefone: '123',
        }),
      ),
    ).toBe('DADOS_INVALIDOS');
  });

  it('completarCadastroConta com CPF de outro jogador grava o resto e devolve aviso', async () => {
    const { u, j } = await contaComJogador();
    await criarJogador({ nome: 'Outro', sexo: 'M', dataNascimento: NASC, cpf: CPF_A });
    const r = await completarCadastroConta(u.id, {
      nome: 'Eva Souza',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: CPF_A,
      rating: 900,
    });
    expect(r.aviso).toBe(
      'Encontramos um cadastro com seus dados. Procure o organizador para vincular seu histórico.',
    );
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({
      nome: 'Eva Souza',
      sexo: 'F',
      dataNascimento: NASC,
      cpf: null,
      rating: 900,
    });
  });

  it('com e-mail de outro jogador omite o e-mail e devolve aviso', async () => {
    const { u, j } = await contaComJogador();
    await criarJogador({ nome: 'Outro', sexo: 'M', dataNascimento: NASC, email: 'x@x.com' });
    const r = await completarCadastroConta(u.id, {
      nome: 'Eva',
      sexo: 'F',
      dataNascimento: NASC,
      email: 'x@x.com',
    });
    expect(r.aviso).toBeDefined();
    expect((await prisma.jogador.findUniqueOrThrow({ where: { id: j.id } })).email).toBeNull();
  });

  it('com e-mail de outro jogador mantém o CPF e descarta só o e-mail', async () => {
    const { u, j } = await contaComJogador();
    await criarJogador({ nome: 'Outro', sexo: 'M', dataNascimento: NASC, email: 'x@x.com' });
    const r = await completarCadastroConta(u.id, {
      nome: 'Eva',
      sexo: 'F',
      dataNascimento: NASC,
      email: 'x@x.com',
      cpf: CPF_A,
    });
    expect(r.aviso).toBeDefined();
    expect(await prisma.jogador.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({
      email: null,
      cpf: CPF_A,
    });
  });

  it('conta sem jogador lança JOGADOR_NAO_ENCONTRADO', async () => {
    expect(
      await codigoDoErro(
        completarCadastroConta('nada', { nome: 'E', sexo: 'F', dataNascimento: NASC }),
      ),
    ).toBe('JOGADOR_NAO_ENCONTRADO');
  });
});
