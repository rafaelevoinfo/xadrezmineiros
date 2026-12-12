import { CartaoTorneio } from '@/components/cartao-torneio';
import type { TorneioResumo } from '@/lib/torneio/consultas';

/** Lista vertical de cartões de torneio, ou um aviso quando vazia. */
export function ListaTorneios({ torneios, vazio }: { torneios: TorneioResumo[]; vazio: string }) {
  if (torneios.length === 0) {
    return (
      <p className="rounded-[20px] border border-dashed border-[#c6cec5] bg-superficie px-6 py-9 text-center text-secundario">
        {vazio}
      </p>
    );
  }
  return (
    <ul className="grid gap-3.5">
      {torneios.map((t) => (
        <li key={t.id}>
          <CartaoTorneio torneio={t} />
        </li>
      ))}
    </ul>
  );
}
