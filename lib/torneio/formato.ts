import type { PartidaPublica } from './consultas';

const fmtNumero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** Pontos e desempates: "2,5", "3", "10,75". */
export function formatarNumero(n: number): string {
  return fmtNumero.format(n);
}

const PLACAR: Record<string, string> = {
  '1-0': '1–0',
  '0-1': '0–1',
  '1/2-1/2': '½–½',
};

/** Texto do resultado: "½–½", "1–0 (W.O.)", "folga" (bye) ou "–" se ainda não jogada. */
export function textoResultado(p: Pick<PartidaPublica, 'negras' | 'resultado' | 'wo'>): string {
  if (p.negras === null || p.resultado === 'bye') return 'folga';
  if (!p.resultado) return '–';
  const placar = PLACAR[p.resultado] ?? p.resultado;
  return p.wo ? `${placar} (W.O.)` : placar;
}
