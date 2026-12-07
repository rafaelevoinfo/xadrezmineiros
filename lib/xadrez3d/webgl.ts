/**
 * Devolve uma função que diz se há WebGL 2. O teste roda uma vez só: criar contextos a cada render
 * esgota o limite do navegador, que então descarta o mais antigo (que pode ser o da cena).
 */
export function criarSondaWebGL(criarCanvas: () => HTMLCanvasElement): () => boolean {
  let resultado: boolean | undefined;
  return () => {
    if (resultado === undefined) {
      try {
        const contexto = criarCanvas().getContext('webgl2');
        resultado = !!contexto;
        contexto?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        resultado = false;
      }
    }
    return resultado;
  };
}
