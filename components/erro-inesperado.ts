import { toast } from 'sonner';

export const ERRO_INESPERADO = 'Erro inesperado. Tente novamente.';

/**
 * Para exceções de server actions ou do cliente de auth chamadas em componentes de cliente
 * (rede caída, banco fora do ar): registra no console e mostra um toast, em vez de deixar a
 * exceção derrubar a página.
 */
export function avisarErroInesperado(e: unknown): void {
  console.error(e);
  toast.error(ERRO_INESPERADO);
}
