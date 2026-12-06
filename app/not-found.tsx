import type { Metadata } from 'next';
import Link from 'next/link';
import { PaginaAviso } from '@/components/pagina-aviso';

export const metadata: Metadata = { title: 'Página não encontrada' };

export default function NaoEncontrado() {
  return (
    <PaginaAviso marca="404" titulo="Página não encontrada">
      <p>
        O endereço pode estar errado, ou o torneio foi excluído. Veja a{' '}
        <Link href="/torneios" className="font-medium text-destaque hover:underline">
          lista de torneios
        </Link>
        .
      </p>
    </PaginaAviso>
  );
}
