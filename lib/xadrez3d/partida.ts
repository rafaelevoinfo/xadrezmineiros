/**
 * A Partida da Ópera (Paul Morphy × Duque de Brunswick e Conde Isouard, Paris, 1858), em casas de
 * origem → destino, para o tabuleiro 3D da página inicial. Domínio público.
 */

type Coluna = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';
type Fileira = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type Casa = `${Coluna}${Fileira}`;

/** ID da peça como no modelo 3D (`King_W`, `Knight_B2`, `Pawn_W5`…; peões sem `_Body`/`_Top`). */
export type IdPeca = string;

export type Posicao = Partial<Record<Casa, IdPeca>>;

export type Movimento = { de: Casa; para: Casa };
/** Um meio-lance: o roque tem dois movimentos; `captura` é a casa da peça capturada. */
export type Lance = { movimentos: Movimento[]; captura?: Casa };

/**
 * Posição inicial com os nomes do modelo "A Beautiful Game". O modelo vem montado numa posição de
 * meio de jogo, então a casa de partida de cada peça é fixada aqui. Brancas numeradas da ala da
 * dama (Castle_W1 em a1); pretas da ala do rei (Castle_B1 em h8, Pawn_B1 em h7).
 */
// prettier-ignore
export const POSICAO_INICIAL: Posicao = {
  a1: 'Castle_W1', b1: 'Knight_W1', c1: 'Bishop_W1', d1: 'Queen_W',
  e1: 'King_W', f1: 'Bishop_W2', g1: 'Knight_W2', h1: 'Castle_W2',
  a2: 'Pawn_W1', b2: 'Pawn_W2', c2: 'Pawn_W3', d2: 'Pawn_W4',
  e2: 'Pawn_W5', f2: 'Pawn_W6', g2: 'Pawn_W7', h2: 'Pawn_W8',
  h8: 'Castle_B1', g8: 'Knight_B1', f8: 'Bishop_B1', e8: 'King_B',
  d8: 'Queen_B', c8: 'Bishop_B2', b8: 'Knight_B2', a8: 'Castle_B2',
  h7: 'Pawn_B1', g7: 'Pawn_B2', f7: 'Pawn_B3', e7: 'Pawn_B4',
  d7: 'Pawn_B5', c7: 'Pawn_B6', b7: 'Pawn_B7', a7: 'Pawn_B8',
};

function lance(de: Casa, para: Casa, captura = false): Lance {
  return { movimentos: [{ de, para }], ...(captura ? { captura: para } : {}) };
}

export const LANCES: Lance[] = [
  lance('e2', 'e4'),
  lance('e7', 'e5'), // 1. e4 e5
  lance('g1', 'f3'),
  lance('d7', 'd6'), // 2. Cf3 d6
  lance('d2', 'd4'),
  lance('c8', 'g4'), // 3. d4 Bg4
  lance('d4', 'e5', true),
  lance('g4', 'f3', true), // 4. dxe5 Bxf3
  lance('d1', 'f3', true),
  lance('d6', 'e5', true), // 5. Dxf3 dxe5
  lance('f1', 'c4'),
  lance('g8', 'f6'), // 6. Bc4 Cf6
  lance('f3', 'b3'),
  lance('d8', 'e7'), // 7. Db3 De7
  lance('b1', 'c3'),
  lance('c7', 'c6'), // 8. Cc3 c6
  lance('c1', 'g5'),
  lance('b7', 'b5'), // 9. Bg5 b5
  lance('c3', 'b5', true),
  lance('c6', 'b5', true), // 10. Cxb5 cxb5
  lance('c4', 'b5', true),
  lance('b8', 'd7'), // 11. Bxb5+ Cbd7
  {
    movimentos: [
      { de: 'e1', para: 'c1' },
      { de: 'a1', para: 'd1' },
    ],
  },
  lance('a8', 'd8'), // 12. O-O-O Td8
  lance('d1', 'd7', true),
  lance('d8', 'd7', true), // 13. Txd7 Txd7
  lance('h1', 'd1'),
  lance('e7', 'e6'), // 14. Td1 De6
  lance('b5', 'd7', true),
  lance('f6', 'd7', true), // 15. Bxd7+ Cxd7
  lance('b3', 'b8'),
  lance('d7', 'b8', true), // 16. Db8+ Cxb8
  lance('d1', 'd8'), // 17. Td8#
];

const cor = (id: IdPeca) => id.split('_')[1]?.[0];

/** Aplica os `n` primeiros meios-lances a partir de `inicial` (sem alterá-la). */
export function posicaoNoLance(inicial: Posicao, n: number): Posicao {
  const p: Posicao = { ...inicial };
  for (const [i, l] of LANCES.slice(0, n).entries()) {
    for (const { de, para } of l.movimentos) {
      const peca = p[de];
      if (!peca) throw new Error(`Lance ${i + 1}: casa ${de} está vazia.`);
      const alvo = p[para];
      if (alvo && (l.captura !== para || cor(alvo) === cor(peca))) {
        throw new Error(`Lance ${i + 1}: ${para} está ocupada por ${alvo}.`);
      }
      delete p[de];
      p[para] = peca;
    }
  }
  return p;
}
