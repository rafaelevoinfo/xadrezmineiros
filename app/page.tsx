import { TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { TabuleiroAnimado } from '@/components/inicio/tabuleiro-animado';
import { Logo } from '@/components/logo';
import { RedesSociais } from '@/components/redes-sociais';

export default function Inicio() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-12">
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <div className="w-full max-w-[260px] sm:max-w-[340px]">
            <Logo tamanho="lg" />
          </div>
          <h1 className="mt-6 font-titulo text-3xl text-texto sm:text-4xl">
            Junte-se a nós e evolua!
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-secundario sm:text-lg">
            XadrezMineiros é um grupo de pessoas de Mineiros-GO apaixonadas pelo jogo de xadrez que
            se reuniram em prol da evolução mútua e disseminação do esporte.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-4 lg:justify-start">
            <Link
              href="/torneios"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-destaque px-5 py-2.5 font-medium text-white shadow-sm transition-colors hover:bg-destaque/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
            >
              <TrophyIcon aria-hidden className="size-5" />
              Ver torneios
            </Link>
            <RedesSociais tamanho="md" />
          </div>
        </div>
        <TabuleiroAnimado />
      </section>
    </div>
  );
}
