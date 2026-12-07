import { describe, expect, it } from 'vitest';
import { mapearCasas } from '@/lib/xadrez3d/casas';
import { LANCES, posicaoNoLance, type Casa, type IdPeca } from '@/lib/xadrez3d/partida';
import { estadoNoTempo } from '@/lib/xadrez3d/tempo';

const COLUNAS = 'abcdefgh';
const FUNDO = ['Castle', 'Knight', 'Bishop', 'Queen', 'King', 'Bishop', 'Knight', 'Castle'];

/** Posição inicial padrão com os IDs do modelo "A Beautiful Game". */
function posicaoPadrao(): Partial<Record<Casa, IdPeca>> {
  const p: Partial<Record<Casa, IdPeca>> = {};
  const contagem: Record<string, number> = {};
  for (const [cor, fileiraFundo, fileiraPeoes] of [
    ['W', 1, 2],
    ['B', 8, 7],
  ] as const) {
    FUNDO.forEach((tipo, i) => {
      const unico = tipo === 'King' || tipo === 'Queen';
      const chave = `${tipo}_${cor}`;
      contagem[chave] = (contagem[chave] ?? 0) + 1;
      p[`${COLUNAS[i]}${fileiraFundo}` as Casa] = unico ? chave : `${chave}${contagem[chave]}`;
    });
    for (let i = 0; i < 8; i++) p[`${COLUNAS[i]}${fileiraPeoes}` as Casa] = `Pawn_${cor}${i + 1}`;
  }
  return p;
}

describe('Partida da Ópera', () => {
  it('tem 33 meios-lances', () => {
    expect(LANCES).toHaveLength(33);
  });

  it('termina na posição do mate de Morphy', () => {
    const final = posicaoNoLance(posicaoPadrao(), 33);
    expect(Object.keys(final)).toHaveLength(20);
    expect(final).toMatchObject({
      c1: 'King_W',
      d8: 'Castle_W2',
      g5: 'Bishop_W1',
      e4: 'Pawn_W5',
      e8: 'King_B',
      e6: 'Queen_B',
      b8: 'Knight_B2',
      f8: 'Bishop_B2',
      h8: 'Castle_B2',
      e5: 'Pawn_B4',
    });
  });

  it('o roque grande (23º meio-lance) move rei e torre', () => {
    const p = posicaoNoLance(posicaoPadrao(), 23);
    expect(p.c1).toBe('King_W');
    expect(p.d1).toBe('Castle_W1');
    expect(p.e1).toBeUndefined();
    expect(p.a1).toBeUndefined();
  });

  it('lance saindo de casa vazia lança erro', () => {
    expect(() => posicaoNoLance({ e2: 'Pawn_W5' }, 2)).toThrow();
  });

  it('posicaoNoLance(0) devolve a posição inicial sem alterá-la', () => {
    const inicial = posicaoPadrao();
    posicaoNoLance(inicial, 33);
    expect(posicaoNoLance(inicial, 0)).toEqual(posicaoPadrao());
  });
});

describe('mapearCasas', () => {
  function pecasEm(espelhado: boolean) {
    return Object.entries(posicaoPadrao()).map(([casa, id]) => {
      const coluna = COLUNAS.indexOf(casa[0]);
      const fileira = Number(casa[1]) - 1;
      return {
        id: id!,
        x: (espelhado ? -1 : 1) * coluna * 0.06,
        z: (espelhado ? 1 : -1) * fileira * 0.06,
      };
    });
  }

  it('reconhece as casas no sentido normal', () => {
    expect(mapearCasas(pecasEm(false)).posicao).toEqual(posicaoPadrao());
  });

  it('reconhece as casas com o tabuleiro espelhado', () => {
    expect(mapearCasas(pecasEm(true)).posicao).toEqual(posicaoPadrao());
  });

  it('dá o centro de casas vazias, como e4', () => {
    const { centro } = mapearCasas(pecasEm(false));
    expect(centro('e4').x).toBeCloseTo(4 * 0.06);
    expect(centro('e4').z).toBeCloseTo(-3 * 0.06);
    const espelhado = mapearCasas(pecasEm(true)).centro('e4');
    expect(espelhado.x).toBeCloseTo(-4 * 0.06);
    expect(espelhado.z).toBeCloseTo(3 * 0.06);
  });
});

describe('estadoNoTempo', () => {
  it('começa com uma pausa', () => {
    expect(estadoNoTempo(0.5)).toMatchObject({ lance: 0, pausado: true });
  });

  it('meio do primeiro lance', () => {
    const e = estadoNoTempo(1 + 0.6);
    expect(e.lance).toBe(0);
    expect(e.pausado).toBe(false);
    expect(e.progresso).toBeCloseTo(0.5);
  });

  it('pausa no mate', () => {
    expect(estadoNoTempo(1 + 33 * 1.2 + 1)).toMatchObject({ lance: 33, pausado: true });
  });

  it('recomeça depois do mate', () => {
    expect(estadoNoTempo(1 + 33 * 1.2 + 4 + 0.5)).toMatchObject({ lance: 0, pausado: true });
  });
});
