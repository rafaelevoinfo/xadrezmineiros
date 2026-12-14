import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { POR_PAGINA } from '@/lib/paginacao';
import { cn } from '@/lib/utils';

type Props = {
  pagina: number;
  totalPaginas: number;
  total: number;
  /** Caminho da listagem, ex. "/admin/jogadores". */
  caminho: string;
  /** Outros parâmetros da URL que a navegação mantém (ex.: a busca). */
  parametros?: Record<string, string>;
  /** Nome dos itens no plural, ex. "jogadores". */
  itens: string;
};

const BOTAO =
  'inline-flex h-10 items-center gap-1 rounded-full border border-borda bg-superficie px-4 text-sm font-medium text-texto transition-colors hover:border-destaque hover:text-destaque';

/** Anterior / Próxima pelos parâmetros da URL (`?pagina=`), sem JavaScript no cliente. */
export function Paginacao({ pagina, totalPaginas, total, caminho, parametros = {}, itens }: Props) {
  if (total === 0) return null;
  const href = (p: number) => {
    const q = new URLSearchParams(Object.entries(parametros).filter(([, v]) => v !== ''));
    if (p > 1) q.set('pagina', String(p));
    const s = q.toString();
    return s ? `${caminho}?${s}` : caminho;
  };
  const de = (pagina - 1) * POR_PAGINA + 1;
  const ate = Math.min(pagina * POR_PAGINA, total);

  return (
    <nav
      aria-label="Paginação"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borda pt-4"
    >
      <p className="text-sm text-secundario" aria-live="polite">
        {de === ate ? de : `${de}–${ate}`} de {total} {itens}
      </p>
      {totalPaginas > 1 && (
        <div className="flex items-center gap-2">
          <LinkPagina href={href(pagina - 1)} ativo={pagina > 1} rotulo="Página anterior">
            <ChevronLeft className="size-4" aria-hidden />
            Anterior
          </LinkPagina>
          <span className="px-1 text-sm text-secundario tabular-nums">
            {pagina} / {totalPaginas}
          </span>
          <LinkPagina href={href(pagina + 1)} ativo={pagina < totalPaginas} rotulo="Próxima página">
            Próxima
            <ChevronRight className="size-4" aria-hidden />
          </LinkPagina>
        </div>
      )}
    </nav>
  );
}

function LinkPagina({
  href,
  ativo,
  rotulo,
  children,
}: {
  href: string;
  ativo: boolean;
  rotulo: string;
  children: React.ReactNode;
}) {
  if (!ativo) {
    return (
      <span aria-disabled="true" className={cn(BOTAO, 'pointer-events-none opacity-40')}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={rotulo} className={BOTAO}>
      {children}
    </Link>
  );
}
