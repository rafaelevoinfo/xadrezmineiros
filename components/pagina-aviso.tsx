import Link from 'next/link';

type Props = {
  /** Marca grande acima do título, ex. "404". */
  marca: string;
  titulo: string;
  children: React.ReactNode;
  /** Ação extra ao lado do link para o início (ex. "Tentar de novo"). */
  acao?: React.ReactNode;
};

/** Página de aviso (404, erro) no tema do site, com link para o início. */
export function PaginaAviso({ marca, titulo, children, acao }: Props) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 pt-16 pb-20 text-center sm:pt-24">
      <p aria-hidden className="font-titulo text-6xl font-bold text-destaque sm:text-7xl">
        {marca}
      </p>
      <h1 className="mt-4 font-titulo text-2xl text-texto sm:text-3xl">{titulo}</h1>
      <div className="mt-3 text-secundario">{children}</div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {acao}
        <Link
          href="/"
          className="rounded-md bg-destaque px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-destaque/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
        >
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
