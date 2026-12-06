export class ErroDominio extends Error {
  readonly codigo: string;

  constructor(codigo: string, mensagem: string) {
    super(mensagem);
    this.name = 'ErroDominio';
    this.codigo = codigo;
  }
}

export type ResultadoAcao<T = void> =
  | { ok: true; dados: T }
  | { ok: false; erro: string; codigo?: string };

/** Converte `ErroDominio` em `{ ok: false }`; qualquer outro erro é relançado. */
export async function executarAcao<T>(fn: () => Promise<T>): Promise<ResultadoAcao<T>> {
  try {
    return { ok: true, dados: await fn() };
  } catch (e) {
    if (e instanceof ErroDominio) return { ok: false, erro: e.message, codigo: e.codigo };
    throw e;
  }
}
