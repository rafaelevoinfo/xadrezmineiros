import Link from 'next/link';

export function Rodape() {
  return (
    <footer className="mt-auto border-t border-borda bg-superficie">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-secundario sm:flex-row">
        <p>
          <span className="font-titulo text-texto">XadrezMineiros</span> · torneios de xadrez
        </p>
        <Link
          href="/torneios"
          className="rounded-sm hover:text-destaque focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
        >
          Todos os torneios
        </Link>
      </div>
    </footer>
  );
}
