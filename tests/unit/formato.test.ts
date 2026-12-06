import { describe, expect, it } from 'vitest';
import { colunasDesempate, formatarNumero, textoResultado } from '@/lib/torneio/formato';

const negras = { nome: 'B' };

describe('textoResultado', () => {
  it.each([
    [{ negras, resultado: '1/2-1/2', wo: false }, '½–½'],
    [{ negras, resultado: '1-0', wo: false }, '1–0'],
    [{ negras, resultado: '0-1', wo: false }, '0–1'],
    [{ negras, resultado: '1-0', wo: true }, '1–0 (W.O.)'],
    [{ negras, resultado: '0-1', wo: true }, '0–1 (W.O.)'],
    [{ negras: null, resultado: 'bye', wo: false }, 'folga'],
    [{ negras: null, resultado: null, wo: false }, 'folga'],
    [{ negras, resultado: null, wo: false }, 'a jogar'],
  ])('%j → %s', (p, esperado) => {
    expect(textoResultado(p)).toBe(esperado);
  });
});

describe('formatarNumero', () => {
  it('usa vírgula e até 2 casas', () => {
    expect(formatarNumero(2.5)).toBe('2,5');
    expect(formatarNumero(3)).toBe('3');
    expect(formatarNumero(10.756)).toBe('10,76');
  });
});

describe('colunasDesempate', () => {
  it('suíço mostra MB, BH e SB; pontos corridos só SB', () => {
    expect(colunasDesempate('SUICO').map((c) => c.sigla)).toEqual(['MB', 'BH', 'SB']);
    expect(colunasDesempate('PONTOS_CORRIDOS').map((c) => c.sigla)).toEqual(['SB']);
  });
});
