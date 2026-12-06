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

/** Texto do resultado: "½–½", "1–0 (W.O.)", "folga" (bye) ou "a jogar" se ainda não jogada. */
export function textoResultado(p: Pick<PartidaPublica, 'negras' | 'resultado' | 'wo'>): string {
  if (p.negras === null || p.resultado === 'bye') return 'folga';
  if (!p.resultado) return 'a jogar';
  const placar = PLACAR[p.resultado] ?? p.resultado;
  return p.wo ? `${placar} (W.O.)` : placar;
}

const DESEMPATES = [
  {
    chave: 'medianBuchholz',
    sigla: 'MB',
    nome: 'Mediana Buchholz',
    descricao:
      'Soma dos pontos dos adversários enfrentados, descartando o melhor e o pior deles. Mede a força dos adversários sem que um resultado extremo pese demais.',
  },
  {
    chave: 'buchholz',
    sigla: 'BH',
    nome: 'Buchholz',
    descricao:
      'Soma dos pontos de todos os adversários enfrentados. Quem enfrentou adversários mais fortes fica à frente.',
  },
  {
    chave: 'sonnebornBerger',
    sigla: 'SB',
    nome: 'Sonneborn-Berger',
    descricao:
      'Soma dos pontos dos adversários que o jogador venceu, mais metade dos pontos dos adversários com quem empatou. Valoriza bons resultados contra quem foi bem no torneio.',
  },
] as const;

/**
 * Colunas de desempate da classificação, conforme os critérios do motor: o suíço usa MB, BH e
 * SB; pontos corridos usa SB e depois confronto direto (que não tem número a mostrar).
 */
export function colunasDesempate(tipo: 'SUICO' | 'PONTOS_CORRIDOS') {
  return tipo === 'SUICO' ? DESEMPATES : DESEMPATES.filter((d) => d.chave === 'sonnebornBerger');
}
