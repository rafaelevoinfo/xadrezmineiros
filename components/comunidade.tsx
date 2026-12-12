'use client';

import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { IconeWhatsApp, Xadrezinho } from '@/components/icones';
import { LINK_WHATSAPP, RedesSociais } from '@/components/redes-sociais';
import { XIcon } from 'lucide-react';

/** Botão "Comunidade" que abre o painel com o convite para o grupo (folha inferior no celular). */
export function Comunidade({
  className,
  children,
  aberto,
  aoMudar,
}: {
  className?: string;
  /** Conteúdo do botão; sem ele, o painel é controlado por `aberto`/`aoMudar`. */
  children?: ReactNode;
  aberto?: boolean;
  aoMudar?: (aberto: boolean) => void;
}) {
  return (
    <Dialog.Root open={aberto} onOpenChange={aoMudar}>
      {children && <Dialog.Trigger className={className}>{children}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#03160fd1] backdrop-blur-[5px] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-fundo px-[22px] pt-[30px] pb-[max(25px,env(safe-area-inset-bottom))] text-texto outline-none data-open:animate-subir min-[681px]:inset-auto min-[681px]:top-1/2 min-[681px]:left-1/2 min-[681px]:w-[min(490px,92%)] min-[681px]:-translate-x-1/2 min-[681px]:-translate-y-1/2 min-[681px]:rounded-[26px] min-[681px]:p-9">
          <Dialog.Close
            aria-label="Fechar"
            className="absolute top-[18px] right-[18px] grid size-11 place-items-center rounded-full border border-[#d2dacf] transition-colors [@media(hover:hover)]:hover:bg-destaque [@media(hover:hover)]:hover:text-white"
          >
            <XIcon className="size-5" aria-hidden />
          </Dialog.Close>
          <p className="flex items-center gap-3 text-[11px] font-bold tracking-[2.25px] text-destaque uppercase">
            <Xadrezinho />
            Comunidade
          </p>
          <Dialog.Title className="mt-[26px] mb-[18px] font-titulo text-[32px] leading-[1.08] font-[510] tracking-[-0.04em] min-[681px]:text-[38px]">
            XadrezMineiros
          </Dialog.Title>
          <Dialog.Description className="my-[15px] text-secundario">
            Somos um grupo de enxadristas de Mineiros, em Goiás. Jogamos juntos para aprender uns
            com os outros e levar o xadrez a mais pessoas.
          </Dialog.Description>
          <p className="my-[15px] text-secundario">
            Quer jogar uma partida ou saber sobre o próximo encontro? Fale com a gente pelo
            WhatsApp.
          </p>
          <a
            href={LINK_WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-destaque px-6 text-[15px] font-bold text-white transition-colors active:scale-[.97] [@media(hover:hover)]:hover:bg-[#235c45]"
          >
            <IconeWhatsApp />
            Conversar no WhatsApp
          </a>
          <RedesSociais fundo="claro" sem={['WhatsApp']} className="mt-[18px] justify-center" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
