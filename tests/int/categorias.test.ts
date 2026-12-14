import { revalidatePath } from 'next/cache';
import { describe, expect, it, vi } from 'vitest';
import {
  atualizarCategoriaAcao,
  criarCategoriaAcao,
  definirMembroCategoriaAcao,
  excluirCategoriaAcao,
} from '@/app/actions/categorias';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { mensagensErro } from '@/lib/erros';
import {
  atualizarCategoria,
  criarCategoria,
  definirMembroCategoria,
  excluirCategoria,
} from '@/lib/torneio/categorias';
import {
  classificacaoDaCategoria,
  obterTorneioAdmin,
  obterTorneioPublico,
} from '@/lib/torneio/consultas';
import { criarTorneio, inscreverJogador } from '@/lib/torneio/servico';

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

const nasc = (s: string) => new Date(`${s}T00:00:00Z`);

async function torneio() {
  const { id } = await criarTorneio({
    nome: 'Aberto',
    local: 'Clube',
    tipo: 'SUICO',
    qtdeRodadas: 3,
    ritmo: '10+0',
    // 24/01/2027, 14h em São Paulo
    dataInicio: new Date('2027-01-24T17:00:00Z'),
    inscricoesAbertas: true,
  });
  return id;
}

/** Ana (F, 11 anos), Bia (F, 30), Caio (M, 12 no dia), Davi (M, sem nascimento). */
async function torneioComJogadores() {
  const id = await torneio();
  const dados = [
    { nome: 'Ana', sexo: 'F' as const, rating: 1400, dataNascimento: nasc('2015-03-10') },
    { nome: 'Bia', sexo: 'F' as const, rating: 1800, dataNascimento: nasc('1996-05-01') },
    { nome: 'Caio', sexo: 'M' as const, rating: 1600, dataNascimento: nasc('2015-01-24') },
    { nome: 'Davi', sexo: 'M' as const, rating: 1500, dataNascimento: null },
  ];
  const tj: Record<string, string> = {};
  for (const d of dados) {
    const j = await prisma.jogador.create({ data: d });
    await inscreverJogador(id, j.id, { porAdmin: true });
    tj[d.nome] = (await prisma.torneioJogador.findFirstOrThrow({ where: { jogadorId: j.id } })).id;
  }
  return { id, tj };
}

const regra = (nome: string, extra: Partial<Parameters<typeof criarCategoria>[1]> = {}) => ({
  nome,
  idadeMin: null,
  idadeMax: null,
  sexo: null,
  ...extra,
});

describe('categorias', () => {
  it('a regra decide quem entra; idade conta no dia do torneio', async () => {
    const { id, tj } = await torneioComJogadores();
    await criarCategoria(id, regra('Sub-12', { idadeMax: 12 }));
    await criarCategoria(id, regra('Feminino', { sexo: 'F' }));
    await criarCategoria(id, regra('Convidados'));

    const t = await obterTorneioPublico(id);
    const por = Object.fromEntries(t!.categorias.map((c) => [c.nome, c]));
    expect(new Set(por['Sub-12'].membros)).toEqual(new Set([tj.Ana, tj.Caio]));
    expect(por['Sub-12'].regra).toBe('Até 12 anos');
    expect(new Set(por.Feminino.membros)).toEqual(new Set([tj.Ana, tj.Bia]));
    expect(por.Convidados.membros).toEqual([]);
    // O DTO público não carrega sexo nem nascimento de jogador, nem a regra crua.
    const json = JSON.stringify(t);
    for (const proibido of ['dataNascimento', '"sexo"', 'idadeMax', 'automaticos']) {
      expect(json).not.toContain(proibido);
    }
  });

  it('ajuste manual inclui e tira; voltar ao que a regra diz apaga o ajuste', async () => {
    const { id, tj } = await torneioComJogadores();
    const cat = await criarCategoria(id, regra('Sub-12', { idadeMax: 12 }));

    await definirMembroCategoria(cat, tj.Davi, true); // sem nascimento: entra à mão
    await definirMembroCategoria(cat, tj.Caio, false); // cumpre a regra, mas sai
    let c = (await obterTorneioAdmin(id))!.categorias[0];
    expect(new Set(c.membros)).toEqual(new Set([tj.Ana, tj.Davi]));
    expect(new Set(c.automaticos)).toEqual(new Set([tj.Ana, tj.Caio]));
    expect(await prisma.categoriaAjuste.count()).toBe(2);

    await definirMembroCategoria(cat, tj.Caio, true);
    expect(await prisma.categoriaAjuste.count()).toBe(1);
    c = (await obterTorneioAdmin(id))!.categorias[0];
    expect(new Set(c.membros)).toEqual(new Set([tj.Ana, tj.Caio, tj.Davi]));

    // Mudar a regra mantém os ajustes (Davi); Caio voltara a ser só "pela regra" e sai.
    await atualizarCategoria(cat, regra('Sub-12', { idadeMax: 11 }));
    c = (await obterTorneioAdmin(id))!.categorias[0];
    expect(new Set(c.membros)).toEqual(new Set([tj.Ana, tj.Davi]));
    expect(c.automaticos).toEqual([tj.Ana]);

    await excluirCategoria(cat);
    expect(await prisma.categoriaAjuste.count()).toBe(0);
  });

  it('inscrito de outro torneio não entra', async () => {
    const { id } = await torneioComJogadores();
    const { tj: outros } = await torneioComJogadores();
    const cat = await criarCategoria(id, regra('Feminino', { sexo: 'F' }));
    await expect(definirMembroCategoria(cat, outros.Ana, true)).rejects.toMatchObject({
      codigo: 'INSCRICAO_NAO_ENCONTRADA',
    });
  });

  it('validação e nome repetido', async () => {
    const id = await torneio();
    await expect(criarCategoria(id, regra('  '))).rejects.toMatchObject({
      codigo: 'DADOS_INVALIDOS',
    });
    await expect(
      criarCategoria(id, regra('Juvenil', { idadeMin: 18, idadeMax: 15 })),
    ).rejects.toMatchObject({ message: 'A idade mínima não pode passar da máxima.' });
    await criarCategoria(id, regra('Feminino', { sexo: 'F' }));
    await expect(criarCategoria(id, regra('Feminino'))).rejects.toMatchObject({
      codigo: 'CATEGORIA_DUPLICADA',
    });
    await expect(criarCategoria('nao-existe', regra('X'))).rejects.toMatchObject({
      codigo: 'TORNEIO_NAO_ENCONTRADO',
    });
  });

  it('classificação da categoria segue a geral e reconta as posições', () => {
    const j = (id: string, posicao: number) => ({
      torneioJogadorId: id,
      nome: id,
      rating: 0,
      pontos: 0,
      posicao,
      ativo: true,
      desempates: null,
      checkin: true,
    });
    const geral = [j('a', 1), j('b', 2), j('c', 3), j('d', 4)];
    expect(
      classificacaoDaCategoria(geral, { membros: ['d', 'b'] }).map((x) => [
        x.torneioJogadorId,
        x.posicao,
      ]),
    ).toEqual([
      ['b', 1],
      ['d', 2],
    ]);
  });
});

async function logar(role: 'ADMIN' | 'USUARIO') {
  const user = await prisma.user.create({
    data: { id: `u-${role}`, name: 'Org', email: `org-${role.toLowerCase()}@x.com`, role },
  });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as never);
}

function form(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

describe('actions de categoria', () => {
  it('admin cria, edita, ajusta e exclui pelo formulário', async () => {
    const { id, tj } = await torneioComJogadores();
    await logar('ADMIN');
    expect(
      await criarCategoriaAcao(
        id,
        form({ nome: 'Sub-12', idadeMin: '', idadeMax: '12', sexo: 'todos' }),
      ),
    ).toEqual({ ok: true, dados: undefined });
    const cat = await prisma.categoria.findFirstOrThrow();
    expect(cat).toMatchObject({ idadeMin: null, idadeMax: 12, sexo: null });
    expect(revalidatePath).toHaveBeenCalledWith(`/torneios/${id}`);

    expect(
      await atualizarCategoriaAcao(cat.id, form({ nome: 'Sub-12 F', idadeMax: '12', sexo: 'F' })),
    ).toMatchObject({ ok: true });
    expect(await prisma.categoria.findFirstOrThrow()).toMatchObject({
      nome: 'Sub-12 F',
      sexo: 'F',
    });

    expect(await criarCategoriaAcao(id, form({ nome: 'X', sexo: 'Z' }))).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
      erro: 'Sexo inválido.',
    });
    expect(await criarCategoriaAcao(id, form({ nome: 'X', idadeMin: 'abc' }))).toMatchObject({
      ok: false,
      codigo: 'DADOS_INVALIDOS',
    });

    expect(await definirMembroCategoriaAcao(cat.id, tj.Davi, true)).toMatchObject({ ok: true });
    expect(await definirMembroCategoriaAcao('x'.repeat(80), tj.Davi, true)).toMatchObject({
      ok: false,
      codigo: 'CATEGORIA_NAO_ENCONTRADA',
      erro: mensagensErro.CATEGORIA_NAO_ENCONTRADA,
    });
    expect(await excluirCategoriaAcao(cat.id)).toMatchObject({ ok: true });
    expect(await prisma.categoria.count()).toBe(0);
  });

  it('não admin recebe NAO_AUTORIZADO e nada muda', async () => {
    const { id, tj } = await torneioComJogadores();
    const cat = await criarCategoria(id, regra('Feminino', { sexo: 'F' }));
    await logar('USUARIO');
    vi.mocked(revalidatePath).mockClear();
    const chamadas = [
      () => criarCategoriaAcao(id, form({ nome: 'Intrusa' })),
      () => atualizarCategoriaAcao(cat, form({ nome: 'Hackeada' })),
      () => definirMembroCategoriaAcao(cat, tj.Davi, true),
      () => excluirCategoriaAcao(cat),
    ];
    for (const chamar of chamadas) {
      expect(await chamar()).toMatchObject({ ok: false, codigo: 'NAO_AUTORIZADO' });
    }
    expect(await prisma.categoria.findMany({ select: { nome: true } })).toEqual([
      { nome: 'Feminino' },
    ]);
    expect(await prisma.categoriaAjuste.count()).toBe(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
