import { describe, expect, it } from 'vitest';
import { formatarTelefone, normalizarTelefone, telefoneValido } from '@/lib/telefone';

describe('telefone', () => {
  it('aceita celular e fixo com DDD, com ou sem máscara', () => {
    expect(telefoneValido('(64) 99911-7835')).toBe(true);
    expect(telefoneValido('6436612345')).toBe(true);
    expect(telefoneValido('+55 64 99911-7835')).toBe(true);
  });

  it('recusa números sem DDD, curtos ou com DDD inválido', () => {
    expect(telefoneValido('99911-7835')).toBe(false);
    expect(telefoneValido('123')).toBe(false);
    expect(telefoneValido('(04) 99911-7835')).toBe(false);
  });

  it('normaliza para DDD + número, sem o 55 do país', () => {
    expect(normalizarTelefone('+55 (64) 99911-7835')).toBe('64999117835');
    expect(normalizarTelefone('(64) 3661-2345')).toBe('6436612345');
  });

  it('formata para exibição', () => {
    expect(formatarTelefone('64999117835')).toBe('(64) 99911-7835');
    expect(formatarTelefone('6436612345')).toBe('(64) 3661-2345');
  });
});
