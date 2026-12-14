'use server';

import { revalidatePath } from 'next/cache';
import { ErroDominio, executarAcao, mensagemErro, type ResultadoAcao } from '@/lib/erros';
import { exigirAdmin } from '@/lib/sessao';
import {
  atualizarCategoria,
  criarCategoria,
  definirMembroCategoria,
  excluirCategoria,
  type DadosCategoria,
} from '@/lib/torneio/categorias';

async function acaoAdmin<T>(fn: () => Promise<T>): Promise<ResultadoAcao<T>> {
  const r = await executarAcao(async () => {
    await exigirAdmin();
    return fn();
  });
  return r.ok ? r : { ...r, erro: mensagemErro(r.codigo, r.erro) };
}

function id(valor: unknown, codigo: string, mensagem: string): string {
  if (typeof valor !== 'string' || !valor || valor.length > 64) {
    throw new ErroDominio(codigo, mensagem);
  }
  return valor;
}
const idTorneio = (v: unknown) => id(v, 'TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
const idCategoria = (v: unknown) => id(v, 'CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');
const idInscricao = (v: unknown) => id(v, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');

/** Campo numérico opcional do formulário: vazio vira `null`; texto inválido vira `NaN` (o zod recusa). */
function idade(f: FormData, campo: string): number | null {
  const v = f.get(campo);
  if (typeof v !== 'string' || v.trim() === '') return null;
  return Number(v);
}

function lerCategoria(f: FormData): DadosCategoria {
  const sexo = f.get('sexo');
  return {
    nome: String(f.get('nome') ?? ''),
    idadeMin: idade(f, 'idadeMin'),
    idadeMax: idade(f, 'idadeMax'),
    // Valor fora de M/F segue para o zod, que o recusa.
    sexo: typeof sexo === 'string' && sexo !== '' && sexo !== 'todos' ? (sexo as 'M' | 'F') : null,
  };
}

function revalidar(torneioId: string) {
  revalidatePath(`/torneios/${torneioId}`);
  revalidatePath(`/admin/torneios/${torneioId}`);
}

export async function criarCategoriaAcao(torneioId: string, f: FormData): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const tid = idTorneio(torneioId);
    await criarCategoria(tid, lerCategoria(f));
    revalidar(tid);
  });
}

export async function atualizarCategoriaAcao(
  categoriaId: string,
  f: FormData,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const tid = await atualizarCategoria(idCategoria(categoriaId), lerCategoria(f));
    revalidar(tid);
  });
}

export async function excluirCategoriaAcao(categoriaId: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const tid = await excluirCategoria(idCategoria(categoriaId));
    revalidar(tid);
  });
}

/** Ajuste manual: põe ou tira o inscrito da categoria. */
export async function definirMembroCategoriaAcao(
  categoriaId: string,
  torneioJogadorId: string,
  membro: boolean,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const tid = await definirMembroCategoria(
      idCategoria(categoriaId),
      idInscricao(torneioJogadorId),
      membro === true,
    );
    revalidar(tid);
  });
}
