import { describe, expect, it } from 'vitest';
import { lerPagina, paginar } from '@/lib/paginacao';

describe('lerPagina', () => {
  it('aceita inteiros ≥ 1 e troca o resto por 1', () => {
    expect(lerPagina('3')).toBe(3);
    for (const v of [undefined, '', '0', '-2', '1.5', 'abc', ['2']]) expect(lerPagina(v)).toBe(1);
  });
});

describe('paginar', () => {
  const lista = Array.from({ length: 45 }, (_, i) => i);
  const pagina = (n: number) =>
    paginar(
      n,
      async () => lista.length,
      async (skip, take) => lista.slice(skip, skip + take),
    );

  it('fatia em páginas de 20 e limita à última', async () => {
    expect(await pagina(1)).toMatchObject({ total: 45, pagina: 1, totalPaginas: 3 });
    expect((await pagina(3)).itens).toEqual([40, 41, 42, 43, 44]);
    expect((await pagina(9)).pagina).toBe(3);
  });

  it('sem itens: página 1 de 1, sem buscar', async () => {
    const r = await paginar(
      5,
      async () => 0,
      async () => {
        throw new Error('não deveria buscar');
      },
    );
    expect(r).toEqual({ itens: [], total: 0, pagina: 1, totalPaginas: 1 });
  });
});
