'use client';

import { useEffect } from 'react';
import { PaginaAviso } from '@/components/pagina-aviso';

export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <PaginaAviso
      marca="♞"
      titulo="Algo deu errado"
      acao={
        <button
          type="button"
          onClick={() => retry()}
          className="cursor-pointer rounded-md border border-destaque px-4 py-2 text-sm font-medium text-destaque transition-colors hover:bg-destaque/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
        >
          Tentar de novo
        </button>
      }
    >
      <p>Não foi possível carregar esta página agora. Tente de novo em instantes.</p>
    </PaginaAviso>
  );
}
