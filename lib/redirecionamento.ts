const BASE = 'http://destino.invalid';

/** Cabeçalho que o `proxy.ts` preenche com o caminho pedido na área do admin. */
export const CABECALHO_CAMINHO = 'x-caminho-admin';

/**
 * Destino de redirecionamento vindo da URL (`?voltar=`): só aceita caminho relativo do próprio
 * site (começa com `/`, sem `//`, `\` ou caracteres de controle). Qualquer outra coisa vira
 * `padrao`, evitando open redirect.
 */
export function destinoSeguro(valor: unknown, padrao = '/'): string {
  if (typeof valor !== 'string' || !valor.startsWith('/')) return padrao;
  // `//x` e `/\x` são lidos pelo navegador como outro host.
  if (valor.startsWith('//') || valor.startsWith('/\\')) return padrao;
  if (/[\u0000-\u001f\u007f\\]/.test(valor)) return padrao;
  if (/%(0[0-9a-f]|1[0-9a-f]|7f|5c)/i.test(valor)) return padrao;
  try {
    if (new URL(valor, BASE).origin !== BASE) return padrao;
  } catch {
    return padrao;
  }
  return valor;
}
