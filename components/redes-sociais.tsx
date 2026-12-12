import type { ComponentType, SVGProps } from 'react';
import { IconeFacebook, IconeInstagram, IconeWhatsApp } from '@/components/icones';
import { cn } from '@/lib/utils';

export const LINK_WHATSAPP =
  'https://wa.me/5564999117835?text=' +
  encodeURIComponent('Olá, tenho interesse em saber mais sobre o grupo XadrezMineiros!');

export const REDES: {
  nome: string;
  href: string;
  Icone: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  { nome: 'WhatsApp', href: LINK_WHATSAPP, Icone: IconeWhatsApp },
  { nome: 'Instagram', href: 'https://www.instagram.com/xadrezmineiros', Icone: IconeInstagram },
  {
    nome: 'Facebook',
    href: 'https://www.facebook.com/XadrezMineiros-101407585326095',
    Icone: IconeFacebook,
  },
];

/** Botões redondos (44 px) das redes do grupo. `escuro`: sobre o verde do rodapé. */
export function RedesSociais({
  fundo = 'escuro',
  sem = [],
  className,
}: {
  fundo?: 'escuro' | 'claro';
  /** Redes a omitir (ex.: o WhatsApp quando já há um botão para ele). */
  sem?: string[];
  className?: string;
}) {
  return (
    <ul className={cn('flex items-center gap-2.5', className)}>
      {REDES.filter((r) => !sem.includes(r.nome)).map(({ nome, href, Icone }) => (
        <li key={nome}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`XadrezMineiros no ${nome}`}
            title={nome}
            className={cn(
              'grid size-11 place-items-center rounded-full border transition-[background-color,border-color,color,transform] duration-200 active:scale-[.97]',
              fundo === 'escuro'
                ? 'border-white/25 [@media(hover:hover)_and_(pointer:fine)]:hover:border-white/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10'
                : 'border-[#c6cec5] text-destaque [@media(hover:hover)_and_(pointer:fine)]:hover:bg-destaque [@media(hover:hover)_and_(pointer:fine)]:hover:text-white',
            )}
          >
            <Icone />
          </a>
        </li>
      ))}
    </ul>
  );
}
