import { describe, expect, it } from 'vitest';
import {
  formatarData,
  formatarDataHora,
  formatarDataSemFuso,
  lerDataHoraLocal,
  paraDataHoraLocal,
} from '@/lib/datas';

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
  it('formatarDataSemFuso formata em UTC, sem recuar um dia', () => {
    expect(formatarDataSemFuso(new Date('2000-01-15T00:00:00Z'))).toBe('15/01/2000');
  });
  it('paraDataHoraLocal devolve o valor do datetime-local em São Paulo', () => {
    expect(paraDataHoraLocal(new Date('2026-12-06T23:00:00Z'))).toBe('2026-12-06T20:00');
  });
  it('paraDataHoraLocal é o inverso de lerDataHoraLocal', () => {
    for (const v of ['2026-12-06T20:00', '2027-01-01T00:30', '2026-06-15T09:05']) {
      expect(paraDataHoraLocal(lerDataHoraLocal(v))).toBe(v);
    }
  });
});
