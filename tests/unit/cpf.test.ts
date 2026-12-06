import { describe, expect, it } from 'vitest';
import { cpfValido, normalizarCpf } from '@/lib/cpf';

describe('cpf', () => {
  it('valida pelos dígitos verificadores', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('529.982.247-24')).toBe(false);
  });
  it('normaliza para só dígitos', () => {
    expect(normalizarCpf('529.982.247-25')).toBe('52998224725');
  });
});
