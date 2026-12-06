import type { Metadata } from 'next';
import { CartaoTorneio } from '@/components/cartao-torneio';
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
      <h1 className="mb-6 font-titulo text-3xl text-texto">Torneios</h1>
      <FiltrosTorneios busca={busca} finalizados={finalizados} />

      <div className="mt-6" aria-live="polite">
        {torneios.length === 0 ? (
          <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
            {busca.trim()
              ? `Nenhum torneio encontrado para “${busca.trim()}”.`
              : 'Nenhum torneio por enquanto.'}
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-secundario">
              {torneios.length === 1 ? '1 torneio' : `${torneios.length} torneios`}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {torneios.map((t) => (
                <li key={t.id}>
                  <CartaoTorneio torneio={t} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
