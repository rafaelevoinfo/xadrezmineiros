import Link from 'next/link';
import { connection } from 'next/server';
import { CartaoTorneio } from '@/components/cartao-torneio';
import { TabuleiroAnimado } from '@/components/inicio/tabuleiro-animado';
import { Logo } from '@/components/logo';
import { RedesSociais } from '@/components/redes-sociais';
import { listarTorneios, type TorneioResumo } from '@/lib/torneio/consultas';

const LIMITE_POR_SECAO = 6;

export default async function Inicio() {
  // Página dinâmica: o `next build` não consulta o banco.
  await connection();
  const proximos = (await listarTorneios({})).filter((t) => t.status === 'CRIADO');

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-12">
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div className="@container flex flex-col items-center text-center lg:items-start lg:text-left">
          <div className="w-full max-w-[260px] sm:max-w-[340px]">
            <Logo tamanho="lg" />
          </div>
          {/* A largura do título define o centro dos ícones das redes. No desktop, o parágrafo
              tem largura zero neste bloco e transborda para a direita, sem alargá-lo. */}
          <div className="flex w-full flex-col items-center lg:w-fit">
            <h1 className="mt-6 font-titulo text-3xl text-texto sm:text-4xl">
              Junte-se a nós e evolua!
            </h1>
            <div className="lg:w-0 lg:self-start">
              <p className="mt-4 max-w-xl text-base leading-relaxed text-secundario sm:text-lg lg:w-[100cqw]">
                XadrezMineiros é um grupo de pessoas de Mineiros-GO apaixonadas pelo jogo de xadrez
                que se reuniram em prol da evolução mútua e disseminação do esporte.
              </p>
            </div>
            <RedesSociais tamanho="md" className="mt-8 justify-center" />
          </div>
        </div>
        <TabuleiroAnimado />
      </section>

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
