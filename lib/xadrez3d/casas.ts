import type { Casa, IdPeca, Posicao } from './partida';

export type PecaNoEspaco = { id: IdPeca; x: number; z: number };
export type Tabuleiro = {
  /** Casa de cada peça na posição inicial. */
  posicao: Posicao;
  /** Centro de uma casa qualquer (ocupada ou não) no espaço do modelo. */
  centro: (casa: Casa) => { x: number; z: number };
};

const COLUNAS = 'abcdefgh';

/**
 * Descobre a grade do tabuleiro pelas torres dos cantos: `Castle_W1` em a1, `Castle_W2` em h1 e
 * `Castle_B2` em a8. Medir de canto a canto dilui o quanto cada peça do modelo está fora do centro
 * da casa, e o sentido do tabuleiro (espelhado ou não) sai das próprias peças.
 */
export function mapearCasas(pecas: PecaNoEspaco[]): Tabuleiro {
  const achar = (id: IdPeca) => {
    const p = pecas.find((q) => q.id === id);
    if (!p) throw new Error(`Peça ${id} não encontrada no modelo.`);
    return p;
  };
  const a1 = achar('Castle_W1');
  const h1 = achar('Castle_W2');
  const a8 = achar('Castle_B2');
  const passoColuna = (h1.x - a1.x) / 7;
  const passoFileira = (a8.z - a1.z) / 7;
  if (Math.abs(passoColuna) < 1e-6 || Math.abs(passoFileira) < 1e-6) {
    throw new Error('Não consegui medir as casas do tabuleiro.');
  }

  const centro = (casa: Casa) => ({
    x: a1.x + COLUNAS.indexOf(casa[0]) * passoColuna,
    z: a1.z + (Number(casa[1]) - 1) * passoFileira,
  });

  const posicao: Posicao = {};
  for (const p of pecas) {
    const c = Math.round((p.x - a1.x) / passoColuna);
    const f = Math.round((p.z - a1.z) / passoFileira);
    if (c < 0 || c > 7 || f < 0 || f > 7) throw new Error(`${p.id} está fora do tabuleiro.`);
    posicao[`${COLUNAS[c]}${f + 1}` as Casa] = p.id;
  }
  return { posicao, centro };
}
