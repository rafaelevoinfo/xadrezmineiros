import { TabuleiroAnimado } from '@/components/inicio/tabuleiro-animado';
import { Logo } from '@/components/logo';
import { RedesSociais } from '@/components/redes-sociais';

export default function Inicio() {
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
    </div>
  );
}
