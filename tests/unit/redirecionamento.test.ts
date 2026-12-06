import { describe, expect, it } from 'vitest';
import { destinoSeguro } from '@/lib/redirecionamento';

describe('destinoSeguro', () => {
  it.each(['/', '/torneios/abc', '/perfil/completar?voltar=/torneios/1', '/torneios?busca=a#x'])(
    'aceita caminho relativo do próprio site: %s',
    (v) => {
      expect(destinoSeguro(v)).toBe(v);
    },
  );

  it.each([
    'https://evil.com',
    '//evil.com',
    '///evil.com',
    '/\\evil.com',
    '\\\\evil.com',
    'javascript:alert(1)',
    'torneios',
    '',
    ' /torneios',
    '/\tevil',
    '/%0a',
  ])('recusa destino externo ou malformado: %j', (v) => {
    expect(destinoSeguro(v)).toBe('/');
  });

  it('recusa valores que não são string', () => {
    expect(destinoSeguro(undefined)).toBe('/');
    expect(destinoSeguro(null)).toBe('/');
    expect(destinoSeguro(['/a', '/b'])).toBe('/');
  });

  it('usa o padrão informado', () => {
    expect(destinoSeguro('//x.com', '/perfil')).toBe('/perfil');
  });
});
