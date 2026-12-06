import { formatarDataHora } from '@/lib/datas';
import type { TorneioPublico } from '@/lib/torneio/consultas';
import { textoResultado } from '@/lib/torneio/formato';
import { cn } from '@/lib/utils';

export function ListaRodadas({ rodadas }: { rodadas: TorneioPublico['rodadas'] }) {
  const ordenadas = [...rodadas].sort((a, b) => b.numero - a.numero);

  return (
    <div className="space-y-6">
      {ordenadas.map((r) => (
        <section key={r.numero} aria-labelledby={`rodada-${r.numero}`}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 border-b border-borda pb-1">
            <h3 id={`rodada-${r.numero}`} className="font-titulo text-lg text-texto">
              Rodada {r.numero}
            </h3>
            <time dateTime={r.dataInicio.toISOString()} className="text-xs text-secundario">
              {formatarDataHora(r.dataInicio)}
            </time>
          </div>
          <ol className="divide-y divide-borda rounded-md border border-borda bg-superficie">
            {r.partidas.map((p, i) => {
              const bye = p.negras === null || p.resultado === 'bye';
              const pendente = !bye && !p.resultado;
              return (
                <li
                  key={p.id}
                  className="grid grid-cols-[2rem_1fr] items-center gap-x-2 px-3 py-2 text-sm sm:grid-cols-[2.5rem_1fr_7rem_1fr]"
                >
                  <span className="row-span-3 text-right text-xs text-secundario tabular-nums sm:row-span-1">
                    <span className="sr-only">Mesa </span>
                    {i + 1}
                  </span>
                  <span className="min-w-0 break-words text-texto sm:text-right">
                    <span className="sr-only">Brancas: </span>
                    {p.brancas.nome}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums sm:text-center sm:text-sm',
                      bye && 'font-normal text-secundario italic',
                      pendente && 'font-normal text-secundario italic',
                      !bye && !pendente && 'text-destaque',
                    )}
                  >
                    <span className="sr-only">Resultado: </span>
                    {textoResultado(p)}
                  </span>
                  <span className="min-w-0 break-words text-texto">
                    {p.negras ? (
                      <>
                        <span className="sr-only">Negras: </span>
                        {p.negras.nome}
                      </>
                    ) : (
                      <span aria-hidden className="hidden sm:inline">
                        &nbsp;
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
