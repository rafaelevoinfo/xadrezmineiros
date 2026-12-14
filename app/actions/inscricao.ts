'use server';

import { revalidatePath } from 'next/cache';
import { ErroDominio, executarAcao, type ResultadoAcao } from '@/lib/erros';
import { exigirSessao, type Sessao } from '@/lib/sessao';
import { cancelarInscricao, inscreverJogador, marcarCheckin } from '@/lib/torneio/servico';

function jogadorDaSessao(sessao: Sessao): string {
  if (!sessao.jogador) {
    throw new ErroDominio('JOGADOR_NAO_ENCONTRADO', 'Jogador da conta não encontrado.');
  }
  return sessao.jogador.id;
}

function validarId(torneioId: unknown): string {
  if (typeof torneioId !== 'string' || !torneioId || torneioId.length > 64) {
    throw new ErroDominio('TORNEIO_NAO_ENCONTRADO', 'Torneio não encontrado.');
  }
  return torneioId;
}

function revalidar(torneioId: string) {
  revalidatePath(`/torneios/${torneioId}`);
  revalidatePath('/perfil');
}

/**
 * Inscreve o jogador da sessão. Sem sexo ou nascimento no perfil devolve o código `PERFIL_INCOMPLETO`; se o
 * torneio tem regulamento, exige `aceitouRegulamento` (código `REGULAMENTO_NAO_ACEITO`).
 */
export async function inscrever(
  torneioId: string,
  aceitouRegulamento = false,
): Promise<ResultadoAcao> {
  const sessao = await exigirSessao();
  return executarAcao(async () => {
    const id = validarId(torneioId);
    await inscreverJogador(id, jogadorDaSessao(sessao), {
      porAdmin: false,
      aceitouRegulamento: aceitouRegulamento === true,
    });
    revalidar(id);
  });
}

/** Cancela a inscrição do jogador da sessão (só enquanto o torneio não começou). */
export async function cancelar(torneioId: string): Promise<ResultadoAcao> {
  const sessao = await exigirSessao();
  return executarAcao(async () => {
    const id = validarId(torneioId);
    await cancelarInscricao(id, jogadorDaSessao(sessao));
    revalidar(id);
  });
}

/** Check-in (ou desfaz) da inscrição do jogador da sessão; só com o check-in liberado. */
export async function fazerCheckin(torneioId: string, presente: boolean): Promise<ResultadoAcao> {
  const sessao = await exigirSessao();
  return executarAcao(async () => {
    const id = validarId(torneioId);
    await marcarCheckin(id, { jogadorId: jogadorDaSessao(sessao) }, presente === true);
    revalidar(id);
  });
}
