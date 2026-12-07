import { LANCES } from './partida';

export const DURACAO_LANCE = 1.2;
export const PAUSA_MATE = 4;
export const PAUSA_INICIO = 1;
export const DURACAO_CICLO = PAUSA_INICIO + LANCES.length * DURACAO_LANCE + PAUSA_MATE;

/**
 * Onde a animação está após `segundos` de reprodução: `lance` é quantos meios-lances já
 * terminaram (ou o índice do que está em andamento) e `progresso` vai de 0 a 1 dentro dele.
 * O ciclo se repete: pausa inicial, os lances, pausa no mate.
 */
export function estadoNoTempo(segundos: number): {
  lance: number;
  progresso: number;
  pausado: boolean;
} {
  const t = ((segundos % DURACAO_CICLO) + DURACAO_CICLO) % DURACAO_CICLO;
  if (t < PAUSA_INICIO) return { lance: 0, progresso: 0, pausado: true };
  const emLances = t - PAUSA_INICIO;
  const lance = Math.floor(emLances / DURACAO_LANCE);
  if (lance >= LANCES.length) return { lance: LANCES.length, progresso: 0, pausado: true };
  return { lance, progresso: (emLances - lance * DURACAO_LANCE) / DURACAO_LANCE, pausado: false };
}
