/** Itens por página nas listagens do admin. */
export const POR_PAGINA = 20;

export interface Pagina<T> {
  itens: T[];
  total: number;
  /** Página atual, a partir de 1, já limitada ao total de páginas. */
  pagina: number;
  totalPaginas: number;
}

/** Lê `?pagina=` da URL: inteiro ≥ 1; qualquer outra coisa vira 1. */
export function lerPagina(valor: unknown): number {
  const n = typeof valor === 'string' ? Number(valor) : NaN;
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/**
 * Conta e busca uma página. Uma página além da última mostra a última (ex.: depois de excluir o
 * último item dela).
 */
export async function paginar<T>(
  pedida: number,
  contar: () => Promise<number>,
  buscar: (skip: number, take: number) => Promise<T[]>,
): Promise<Pagina<T>> {
  const total = await contar();
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const pagina = Math.min(Math.max(1, pedida), totalPaginas);
  const itens = total === 0 ? [] : await buscar((pagina - 1) * POR_PAGINA, POR_PAGINA);
  return { itens, total, pagina, totalPaginas };
}
