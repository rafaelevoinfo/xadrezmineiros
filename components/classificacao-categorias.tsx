import { TabelaClassificacao } from '@/components/tabela-classificacao';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  classificacaoDaCategoria,
  type CategoriaPublica,
  type JogadorPublico,
} from '@/lib/torneio/consultas';

const ABA =
  'h-auto flex-none rounded-full px-3 py-1 text-sm data-active:bg-destaque data-active:text-white';

/** Classificação geral e, havendo categorias, uma aba para cada uma. */
export function ClassificacaoComCategorias({
  geral,
  categorias,
  tipo,
  finalizado,
}: {
  geral: JogadorPublico[];
  categorias: CategoriaPublica[];
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  finalizado: boolean;
}) {
  const tabela = (linhas: JogadorPublico[]) => (
    <TabelaClassificacao
      linhas={linhas}
      tipo={tipo}
      mostrarDesempates
      destacarCampeao={finalizado}
    />
  );
  if (categorias.length === 0) return tabela(geral);
  return (
    <Tabs defaultValue="geral" className="gap-3">
      <TabsList
        aria-label="Categoria"
        className="h-auto w-full justify-start gap-1.5 overflow-x-auto bg-transparent p-0 sm:w-fit"
      >
        <TabsTrigger value="geral" className={ABA}>
          Geral
        </TabsTrigger>
        {categorias.map((c) => (
          <TabsTrigger key={c.id} value={c.id} className={ABA}>
            {c.nome}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="geral">{tabela(geral)}</TabsContent>
      {categorias.map((c) => {
        const linhas = classificacaoDaCategoria(geral, c);
        return (
          <TabsContent key={c.id} value={c.id} className="space-y-2">
            <p className="text-sm text-secundario">{c.regra}</p>
            {linhas.length === 0 ? (
              <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
                Nenhum jogador nesta categoria.
              </p>
            ) : (
              tabela(linhas)
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
