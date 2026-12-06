import { headers } from 'next/headers';
import { CABECALHO_CAMINHO, destinoSeguro } from '@/lib/redirecionamento';
import { exigirAdminPagina } from '@/lib/sessao';

/**
 * Área do admin. A checagem aqui é a primeira barreira; cada página e cada action também
 * verificam (layouts não rodam de novo na navegação do cliente).
 */
export default async function LayoutAdmin({ children }: LayoutProps<'/admin'>) {
  const caminho = destinoSeguro((await headers()).get(CABECALHO_CAMINHO), '/');
  await exigirAdminPagina(caminho);
  return children;
}
