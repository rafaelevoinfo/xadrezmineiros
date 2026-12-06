/** Moldura das páginas de conta (entrar, cadastro, senha): cartão central com título. */
export function PainelConta({
  titulo,
  descricao,
  children,
  largo,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  children: React.ReactNode;
  largo?: boolean;
}) {
  return (
    <div className={`mx-auto px-4 pt-8 pb-16 sm:pt-12 ${largo ? 'max-w-xl' : 'max-w-md'}`}>
      <div className="rounded-md border border-borda bg-superficie p-5 shadow-xs sm:p-8">
        <h1 className="font-titulo text-2xl text-texto sm:text-3xl">{titulo}</h1>
        {descricao && <p className="mt-2 text-sm text-secundario">{descricao}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export const LINK_CONTA = 'font-medium text-destaque hover:underline';
