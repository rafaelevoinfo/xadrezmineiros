import Link from 'next/link';
import { connection } from 'next/server';
import { CartaoTorneio } from '@/components/cartao-torneio';
import { Logo } from '@/components/logo';
import { listarTorneios, type TorneioResumo } from '@/lib/torneio/consultas';

const LIMITE_POR_SECAO = 6;

export default async function Inicio() {
  // Página dinâmica: o `next build` não consulta o banco.
  await connection();
  const torneios = await listarTorneios({});
  const emAndamento = torneios.filter((t) => t.status === 'EM_ANDAMENTO');
  const proximos = torneios.filter((t) => t.status === 'CRIADO');

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <section className="flex flex-col items-center pt-10 pb-8 text-center sm:pt-14">
        <h1 className="flex w-full justify-center">
          <Logo tamanho="lg" />
        </h1>
        <p className="mt-6 max-w-xl text-base text-secundario sm:text-lg">
          Torneios de xadrez com inscrições, rodadas, resultados e classificação em um só lugar.
        </p>
      </section>

      <SecaoTorneios
        id="em-andamento"
        titulo="Em andamento"
        torneios={emAndamento}
        vazio="Nenhum torneio em andamento."
      />
      <SecaoTorneios
        id="proximos"
        titulo="Próximos torneios"
        torneios={proximos}
        vazio="Nenhum torneio agendado por enquanto."
      />
    </div>
  );
}

function SecaoTorneios({
  id,
  titulo,
  torneios,
  vazio,
}: {
  id: string;
  titulo: string;
  torneios: TorneioResumo[];
  vazio: string;
}) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-borda pb-2">
        <h2 id={id} className="font-titulo text-2xl text-texto">
          {titulo}
        </h2>
        <Link
          href="/torneios"
          className="shrink-0 rounded-sm text-sm font-medium text-destaque hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
        >
          Ver todos
        </Link>
      </div>
      {torneios.length === 0 ? (
        <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
          {vazio}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {torneios.slice(0, LIMITE_POR_SECAO).map((t) => (
            <li key={t.id}>
              <CartaoTorneio torneio={t} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
