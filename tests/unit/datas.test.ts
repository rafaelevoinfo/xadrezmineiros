import { describe, expect, it } from 'vitest';
import { formatarData, formatarDataHora, lerDataHoraLocal } from '@/lib/datas';

describe('datas', () => {
  it('lerDataHoraLocal interpreta no fuso de São Paulo', () => {
    expect(lerDataHoraLocal('2026-12-06T20:00').toISOString()).toBe('2026-12-06T23:00:00.000Z');
  });
  it('formatarDataHora exibe no fuso de São Paulo', () => {
    expect(formatarDataHora(new Date('2026-12-06T23:00:00Z'))).toBe('06/12/2026 20:00');
  });
  it('formatarData exibe dia/mês/ano', () => {
    expect(formatarData(new Date('2026-12-06T23:00:00Z'))).toBe('06/12/2026');
  });
});
