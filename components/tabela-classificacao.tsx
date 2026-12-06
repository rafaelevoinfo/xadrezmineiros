import { TrophyIcon } from 'lucide-react';
import type { JogadorPublico } from '@/lib/torneio/consultas';
import { colunasDesempate, formatarNumero } from '@/lib/torneio/formato';
import { cn } from '@/lib/utils';

type Props = {
  linhas: JogadorPublico[];
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  mostrarDesempates?: boolean;
  /** Torneio finalizado: destaca o 1º colocado como campeão. */
  destacarCampeao?: boolean;
};

function Retirado() {
  return (
    <span className="ml-2 rounded-sm border border-borda px-1.5 py-0.5 text-xs font-normal text-secundario">
      retirado
    </span>
  );
}

function Campeao() {
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded-sm bg-destaque px-1.5 py-0.5 text-xs font-semibold text-white">
      <TrophyIcon className="size-3" aria-hidden />
      Campeão
    </span>
  );
}

export function TabelaClassificacao({ linhas, tipo, mostrarDesempates, destacarCampeao }: Props) {
  const colunas = colunasDesempate(tipo);
  const ehCampeao = (j: JogadorPublico) => destacarCampeao === true && j.posicao === 1;
  const desempates = (j: JogadorPublico) => colunas.map((d) => j.desempates?.[d.chave] ?? null);

  return (
    <>
      {/* Telas largas: tabela */}
      <div className="hidden overflow-x-auto rounded-md border border-borda bg-superficie sm:block">
        <table className="w-full text-sm">
          <caption className="sr-only">Classificação</caption>
          <thead>
            <tr className="border-b border-borda text-left text-secundario">
              <th scope="col" className="w-12 px-3 py-2 text-right font-medium">
                #
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Jogador
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Rating
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                Pontos
              </th>
              {mostrarDesempates &&
                colunas.map((d) => (
                  <th key={d.chave} scope="col" className="px-3 py-2 text-right font-medium">
                    <abbr title={d.nome} className="no-underline">
                      {d.sigla}
                    </abbr>
                  </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((j) => (
              <tr
                key={j.torneioJogadorId}
                className={cn(
                  'border-b border-borda last:border-0',
                  ehCampeao(j) && 'bg-destaque/10 font-semibold',
                  !j.ativo && 'text-secundario opacity-60',
                )}
              >
                <td className="px-3 py-2 text-right tabular-nums">{j.posicao}</td>
                <th scope="row" className="px-3 py-2 text-left font-medium text-texto">
                  {j.nome}
                  {ehCampeao(j) && <Campeao />}
                  {!j.ativo && <Retirado />}
                </th>
                <td className="px-3 py-2 text-right tabular-nums">{j.rating}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                  {formatarNumero(j.pontos)}
                </td>
                {mostrarDesempates &&
                  desempates(j).map((v, i) => (
                    <td key={i} className="px-3 py-2 text-right text-secundario tabular-nums">
                      {v === null ? '–' : formatarNumero(v)}
                    </td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: pilha */}
      <ol className="space-y-2 sm:hidden" aria-label="Classificação">
        {linhas.map((j) => (
          <li
            key={j.torneioJogadorId}
            className={cn(
              'rounded-md border border-borda bg-superficie p-3',
              ehCampeao(j) && 'border-destaque bg-destaque/10',
              !j.ativo && 'opacity-60',
            )}
          >
            <div className="flex items-start gap-3">
              <span className="w-7 shrink-0 pt-0.5 text-right font-titulo text-lg text-secundario tabular-nums">
                {j.posicao}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words text-texto">
                  {j.nome}
                  {ehCampeao(j) && <Campeao />}
                  {!j.ativo && <Retirado />}
                </p>
                <p className="text-xs text-secundario">Rating {j.rating}</p>
              </div>
              <span className="shrink-0 text-right">
                <span className="block font-semibold text-texto tabular-nums">
                  {formatarNumero(j.pontos)}
                </span>
                <span className="text-xs text-secundario">pts</span>
              </span>
            </div>
            {mostrarDesempates && (
              <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-borda pt-2 pl-10 text-xs text-secundario">
                {colunas.map((d, i) => {
                  const v = desempates(j)[i];
                  return (
                    <div key={d.chave} className="flex gap-1">
                      <dt>
                        <abbr title={d.nome} className="no-underline">
                          {d.sigla}
                        </abbr>
                      </dt>
                      <dd className="tabular-nums">{v === null ? '–' : formatarNumero(v)}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </li>
        ))}
      </ol>

      {mostrarDesempates && (
        <section
          aria-labelledby="titulo-desempates"
          className="mt-4 rounded-md border border-borda bg-superficie p-4 text-sm"
        >
          <h3 id="titulo-desempates" className="mb-1 font-titulo text-base text-texto">
            Critérios de desempate
          </h3>
          <p className="mb-3 text-secundario">
            Empatados em pontos são ordenados pelos critérios abaixo, nesta ordem.
          </p>
          <ol className="space-y-2">
            {colunas.map((d, i) => (
              <li key={d.chave} className="flex gap-2">
                <span className="shrink-0 font-semibold text-texto tabular-nums">{i + 1}.</span>
                <span>
                  <strong className="text-texto">
                    {d.nome} ({d.sigla})
                  </strong>
                  <span className="text-secundario">: {d.descricao}</span>
                </span>
              </li>
            ))}
            {tipo === 'PONTOS_CORRIDOS' && (
              <li className="flex gap-2">
                <span className="shrink-0 font-semibold text-texto tabular-nums">
                  {colunas.length + 1}.
                </span>
                <span>
                  <strong className="text-texto">Confronto direto</strong>
                  <span className="text-secundario">
                    : resultado das partidas entre os jogadores empatados. Não tem número para
                    mostrar na tabela.
                  </span>
                </span>
              </li>
            )}
          </ol>
        </section>
      )}
    </>
  );
}
