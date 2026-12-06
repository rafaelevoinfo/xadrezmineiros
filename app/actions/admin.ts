'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ErroDominio, executarAcao, mensagemErro, type ResultadoAcao } from '@/lib/erros';
import { lerDadosJogadorDoForm } from '@/lib/formulario-jogador';
import {
  atualizarJogador,
  buscarJogadores,
  criarJogador,
  excluirJogador,
  type DadosJogador,
} from '@/lib/jogadores';
import { exigirAdmin } from '@/lib/sessao';
import { definirPapel, vincularContaAJogador } from '@/lib/usuarios';

/** Toda action desta área passa por aqui: `exigirAdmin()` primeiro, erros em português. */
async function acaoAdmin<T>(fn: () => Promise<T>): Promise<ResultadoAcao<T>> {
  const r = await executarAcao(async () => {
    await exigirAdmin();
    return fn();
  });
  return r.ok ? r : { ...r, erro: mensagemErro(r.codigo, r.erro) };
}

function validarId(valor: unknown, codigo: string, mensagem: string): string {
  if (typeof valor !== 'string' || !valor || valor.length > 64) {
    throw new ErroDominio(codigo, mensagem);
  }
  return valor;
}

const idJogador = (v: unknown) => validarId(v, 'JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
const idUsuario = (v: unknown) => validarId(v, 'USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');

function revalidarAdmin() {
  revalidatePath('/admin/jogadores');
  revalidatePath('/admin/usuarios');
}

/** Cria (`id` nulo) ou edita um jogador com os campos do formulário do admin. */
export async function salvarJogadorAcao(
  id: string | null,
  form: FormData,
): Promise<ResultadoAcao<{ id: string }>> {
  return acaoAdmin(async () => {
    const email = form.get('email');
    const dados = {
      ...lerDadosJogadorDoForm(form),
      email: typeof email === 'string' ? email : null,
    } as unknown as DadosJogador;
    let jogadorId: string;
    if (id === null) {
      jogadorId = (await criarJogador(dados)).id;
    } else {
      jogadorId = idJogador(id);
      await atualizarJogador(jogadorId, dados);
    }
    revalidarAdmin();
    return { id: jogadorId };
  });
}

export async function excluirJogadorAcao(jogadorId: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    await excluirJogador(idJogador(jogadorId));
    revalidarAdmin();
  });
}

/** `propria` é verdadeiro quando o admin mudou o próprio papel (a tela redireciona). */
export async function definirPapelAcao(
  usuarioId: string,
  papel: 'ADMIN' | 'USUARIO',
): Promise<ResultadoAcao<{ propria: boolean }>> {
  return acaoAdmin(async () => {
    const sessao = await exigirAdmin();
    const alvo = idUsuario(usuarioId);
    if (papel !== 'ADMIN' && papel !== 'USUARIO') {
      throw new ErroDominio('DADOS_INVALIDOS', 'Papel inválido.');
    }
    await definirPapel(alvo, papel);
    revalidarAdmin();
    revalidatePath('/', 'layout');
    return { propria: sessao.usuario.id === alvo };
  });
}

export async function vincularContaAcao(
  usuarioId: string,
  jogadorId: string,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    await vincularContaAJogador(idUsuario(usuarioId), idJogador(jogadorId));
    revalidarAdmin();
  });
}

/**
 * Pede o e-mail de redefinição de senha de um usuário. Recebe o **id** (não um e-mail livre):
 * o endereço é buscado no servidor, então a action só dispara para contas existentes. O link
 * nunca volta ao navegador (em desenvolvimento aparece no log do servidor).
 */
export async function enviarRedefinicaoSenhaAcao(usuarioId: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const u = await prisma.user.findUnique({
      where: { id: idUsuario(usuarioId) },
      select: { email: true },
    });
    if (!u) throw new ErroDominio('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');
    await auth.api.requestPasswordReset({
      body: { email: u.email, redirectTo: '/redefinir-senha' },
    });
  });
}

export interface JogadorSemConta {
  id: string;
  nome: string;
  rating: number | null;
  email: string | null;
}

/** Busca do seletor de "Vincular a jogador": só jogadores sem conta. */
export async function buscarJogadoresSemContaAcao(
  termo: string,
): Promise<ResultadoAcao<JogadorSemConta[]>> {
  return acaoAdmin(async () => {
    const t = typeof termo === 'string' ? termo.slice(0, 100) : '';
    const lista = await buscarJogadores(t, { semConta: true });
    return lista.map((j) => ({ id: j.id, nome: j.nome, rating: j.rating, email: j.email }));
  });
}
