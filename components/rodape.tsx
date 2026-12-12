import Link from 'next/link';
import { Marca } from '@/components/cabecalho';
import { Comunidade } from '@/components/comunidade';
import { RedesSociais } from '@/components/redes-sociais';

const LINK =
  'inline-flex min-h-11 items-center transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-dourado';

export function Rodape() {
  return (
    <footer className="mt-auto bg-cabecalho pt-6 pb-[calc(35px+env(safe-area-inset-bottom))] text-[#f8f6ed] min-[681px]:pt-[35px]">
      <div className="mx-auto flex w-[89%] max-w-[1216px] flex-wrap items-center justify-center gap-[13px] min-[681px]:w-[90%] min-[681px]:justify-between min-[681px]:gap-4 min-[1051px]:w-[86%] min-[801px]:flex-nowrap">
        <div className="flex w-full justify-center min-[681px]:w-auto">
          <Marca pequena />
        </div>
        <nav
          aria-label="Rodapé"
          className="order-3 flex w-full flex-wrap justify-center gap-x-4 text-[13px] font-semibold text-[#d1d9d2] min-[381px]:gap-x-4 min-[681px]:justify-start min-[681px]:gap-x-[25px] min-[681px]:text-sm min-[801px]:order-none min-[801px]:w-auto"
        >
          <Link href="/torneios" className={LINK}>
            Todos os torneios
          </Link>
          <Comunidade className={`${LINK} cursor-pointer`}>Comunidade</Comunidade>
          <Link href="/privacidade" className={LINK}>
            Privacidade
          </Link>
        </nav>
        <RedesSociais className="justify-center" />
      </div>
    </footer>
  );
}
