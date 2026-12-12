import type { Metadata } from 'next';
import { ListaTorneios } from '@/components/lista-torneios';
import { listarTorneios } from '@/lib/torneio/consultas';
import { FiltrosTorneios } from './filtros';

export const metadata: Metadata = { title: 'Torneios' };

function texto(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? '';
}

export default async function Torneios({ searchParams }: PageProps<'/torneios'>) {
  const sp = await searchParams;
  const busca = texto(sp.busca).slice(0, 100);
  const finalizados = texto(sp.finalizados) === '1';
  const torneios = await listarTorneios({ busca, incluirFinalizados: finalizados });

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-10">
      <h1 className="mb-6 font-titulo text-4xl text-texto sm:text-5xl">Torneios</h1>
      <FiltrosTorneios busca={busca} finalizados={finalizados} />

      <div className="mt-6" aria-live="polite">
        {torneios.length > 0 && (
          <p className="mb-3 text-sm text-secundario">
            {torneios.length === 1 ? '1 torneio' : `${torneios.length} torneios`}
          </p>
        )}
        <ListaTorneios
          torneios={torneios}
          vazio={
            busca.trim()
              ? `Nenhum torneio encontrado para “${busca.trim()}”.`
              : 'Nenhum torneio por enquanto.'
          }
        />
      </div>
    </div>
  );
}
