'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { ErroDominio, executarAcao, mensagemErro, type ResultadoAcao } from '@/lib/erros';
import { lerDadosJogadorDoForm } from '@/lib/formulario-jogador';
import { lerDadosTorneioDoForm } from '@/lib/formulario-torneio';
import { buscarJogadores, criarJogador } from '@/lib/jogadores';
import { exigirAdmin } from '@/lib/sessao';
import type { ResultadoPartida } from '@/lib/torneio/tipos';
import {
  ajustarRatingInscricao,
  atualizarTorneio,
  cancelarInscricao,
  criarTorneio,
  excluirTorneio,
  finalizarTorneio,
  gerarProximaRodada,
  incluirJogadorAtrasado,
  iniciarTorneio,
  inscreverJogador,
  lancarResultado,
  liberarCheckin,
  marcarCheckin,
  retirarJogador,
  type DadosTorneio,
} from '@/lib/torneio/servico';

/**
 * Toda action do admin passa por aqui: `exigirAdmin()` dentro de `executarAcao` (sem papel
 * ADMIN devolve `NAO_AUTORIZADO` sem tocar no banco) e mensagem de erro em português.
 */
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

const idTorneio = (v: unknown) => validarId(v, 'TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
const idJogador = (v: unknown) => validarId(v, 'JOGADOR_NAO_ENCONTRADO', 'Jogador não encontrado.');
const idInscricao = (v: unknown) =>
  validarId(v, 'INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
const idPartida = (v: unknown) => validarId(v, 'PARTIDA_NAO_ENCONTRADA', 'Partida não encontrada.');

function revalidar(torneioId: string) {
  revalidatePath(`/torneios/${torneioId}`);
  revalidatePath(`/admin/torneios/${torneioId}`);
  revalidatePath('/torneios');
  revalidatePath('/');
}

async function torneioDaInscricao(torneioJogadorId: string): Promise<string> {
  const i = await prisma.torneioJogador.findUnique({
    where: { id: torneioJogadorId },
    select: { torneioId: true },
  });
  if (!i) throw new ErroDominio('INSCRICAO_NAO_ENCONTRADA', 'Inscrição não encontrada.');
  return i.torneioId;
}

async function statusDoTorneio(torneioId: string) {
  const t = await prisma.torneio.findUnique({
    where: { id: torneioId },
    select: { status: true, tipo: true, rodadaAtual: true, qtdeRodadas: true },
  });
  if (!t) throw new ErroDominio('TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
  return t;
}

/** Cria (`id` nulo) ou edita o torneio. Depois do início os campos travados não vêm no form. */
export async function salvarTorneio(
  id: string | null,
  form: FormData,
): Promise<ResultadoAcao<{ id: string }>> {
  return acaoAdmin(async () => {
    const dados = lerDadosTorneioDoForm(form);
    if (id === null) {
      const criado = await criarTorneio(dados as DadosTorneio);
      revalidar(criado.id);
      return criado;
    }
    const torneioId = idTorneio(id);
    await atualizarTorneio(torneioId, dados as Partial<DadosTorneio>);
    revalidar(torneioId);
    return { id: torneioId };
  });
}

export async function excluirTorneioAcao(id: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const torneioId = idTorneio(id);
    await excluirTorneio(torneioId);
    revalidar(torneioId);
  });
}

export async function liberarCheckinAcao(id: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const torneioId = idTorneio(id);
    await liberarCheckin(torneioId);
    revalidar(torneioId);
  });
}

/** Admin marca ou desmarca a presença de um inscrito (com o check-in liberado). */
export async function marcarCheckinAdminAcao(
  torneioId: string,
  torneioJogadorId: string,
  presente: boolean,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    await marcarCheckin(id, { torneioJogadorId: idInscricao(torneioJogadorId) }, presente === true);
    revalidar(id);
  });
}

export async function iniciarTorneioAcao(id: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const torneioId = idTorneio(id);
    await iniciarTorneio(torneioId);
    revalidar(torneioId);
  });
}

/** `resultado` é '1-0', '0-1' ou '1/2-1/2'; no W.O. o vencedor vem no próprio resultado. */
export async function lancarResultadoAcao(
  partidaId: string,
  resultado: ResultadoPartida,
  wo: boolean,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idPartida(partidaId);
    await lancarResultado(id, resultado, { wo: wo === true });
    const p = await prisma.partida.findUnique({
      where: { id },
      select: { rodada: { select: { torneioId: true } } },
    });
    if (p) revalidar(p.rodada.torneioId);
  });
}

/** `rodadaEsperada` é a rodada atual vista na tela: um segundo envio devolve `RODADA_JA_GERADA`. */
export async function gerarProximaRodadaAcao(
  torneioId: string,
  rodadaEsperada: number,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    if (!Number.isInteger(rodadaEsperada) || rodadaEsperada < 1) {
      throw new ErroDominio('DADOS_INVALIDOS', 'Rodada inválida.');
    }
    await gerarProximaRodada(id, rodadaEsperada);
    revalidar(id);
  });
}

export async function finalizarTorneioAcao(id: string): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const torneioId = idTorneio(id);
    await finalizarTorneio(torneioId);
    revalidar(torneioId);
  });
}

/** Inscreve jogador existente; depois do início (só suíço) entra como atrasado. */
export async function inscreverAdminAcao(
  torneioId: string,
  jogadorId: string,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    const jogador = idJogador(jogadorId);
    const t = await statusDoTorneio(id);
    if (t.status === 'CRIADO') await inscreverJogador(id, jogador, { porAdmin: true });
    else await incluirJogadorAtrasado(id, jogador);
    revalidar(id);
  });
}

/**
 * Cria um jogador sem conta e o inscreve (depois do início, como atrasado no suíço). Os serviços
 * usam transações próprias, então não há uma transação única: as situações que impedem a
 * inscrição são checadas antes de criar o jogador; se mesmo assim a inscrição falhar, o jogador
 * (válido, sem conta) fica cadastrado e o erro `JOGADOR_CRIADO_SEM_INSCRICAO` explica o motivo.
 */
export async function criarEInscreverAcao(
  torneioId: string,
  form: FormData,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    const t = await statusDoTorneio(id);
    if (t.status === 'FINALIZADO') {
      throw new ErroDominio('TORNEIO_FINALIZADO', 'O torneio já foi finalizado.');
    }
    if (t.status !== 'CRIADO' && t.tipo !== 'SUICO') {
      throw new ErroDominio(
        'ATRASADO_SO_SUICO',
        'Só é possível incluir jogador atrasado em torneio suíço.',
      );
    }
    if (t.status !== 'CRIADO' && t.rodadaAtual >= t.qtdeRodadas) {
      throw new ErroDominio(
        'TORNEIO_NA_ULTIMA_RODADA',
        'O torneio já está na última rodada; não há rodada para o jogador atrasado.',
      );
    }
    const email = form.get('email');
    const { id: jogadorId } = await criarJogador({
      ...lerDadosJogadorDoForm(form),
      email: typeof email === 'string' ? email : null,
    } as Parameters<typeof criarJogador>[0]);
    try {
      if (t.status === 'CRIADO') await inscreverJogador(id, jogadorId, { porAdmin: true });
      else await incluirJogadorAtrasado(id, jogadorId);
    } catch (e) {
      if (!(e instanceof ErroDominio)) throw e;
      throw new ErroDominio(
        'JOGADOR_CRIADO_SEM_INSCRICAO',
        `O jogador foi criado, mas não foi inscrito: ${mensagemErro(e.codigo, e.message)}`,
      );
    } finally {
      revalidar(id);
    }
  });
}

/** Remove a inscrição antes do início. Depois do início só "Retirar". */
export async function removerInscritoAcao(
  torneioId: string,
  jogadorId: string,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    await cancelarInscricao(id, idJogador(jogadorId));
    revalidar(id);
  });
}

/** Retirada definitiva; partida pendente da rodada atual vira W.O. para o adversário. */
export async function retirarJogadorAcao(
  torneioId: string,
  torneioJogadorId: string,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idTorneio(torneioId);
    await retirarJogador(id, idInscricao(torneioJogadorId));
    revalidar(id);
  });
}

/** Rating usado no emparceiramento; só antes do início. */
export async function ajustarRatingAcao(
  torneioJogadorId: string,
  rating: number,
): Promise<ResultadoAcao> {
  return acaoAdmin(async () => {
    const id = idInscricao(torneioJogadorId);
    if (!Number.isInteger(rating) || rating < 0 || rating > 4000) {
      throw new ErroDominio('DADOS_INVALIDOS', 'O rating deve ser um número inteiro de 0 a 4000.');
    }
    const torneioId = await torneioDaInscricao(id);
    await ajustarRatingInscricao(id, rating);
    revalidar(torneioId);
  });
}

export interface JogadorEncontrado {
  id: string;
  nome: string;
  rating: number | null;
  email: string | null;
}

/** Busca para o seletor de jogadores (só os campos que a tela mostra). */
export async function buscarJogadoresAcao(
  termo: string,
): Promise<ResultadoAcao<JogadorEncontrado[]>> {
  return acaoAdmin(async () => {
    const t = typeof termo === 'string' ? termo.slice(0, 100) : '';
    const lista = await buscarJogadores(t);
    return lista.map((j) => ({ id: j.id, nome: j.nome, rating: j.rating, email: j.email }));
  });
}
