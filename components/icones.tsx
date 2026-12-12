import type { SVGProps } from 'react';
import { cn } from '@/lib/utils';

/** Ícones de traço do modelo visual (24 × 24, traço 1,7). */
function Icone({ className, children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn('size-5 shrink-0', className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconeSeta = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M4 12h16m-7-7 7 7-7 7" />
  </Icone>
);
export const IconeUsuario = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <circle cx="12" cy="7" r="4" />
    <path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
  </Icone>
);
export const IconeRelogio = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 6v6l4 2" />
  </Icone>
);
export const IconeRaio = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M14 2 4 14h7l-1 8 10-12h-7z" />
  </Icone>
);
export const IconePessoas = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <circle cx="9" cy="8" r="3.6" />
    <path d="M2 20v-1q0-5 7-5t7 5v1m-1-16q6 3 0 7m3 3q4 1 4 6" />
  </Icone>
);
export const IconeTaca = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M6 4h12v5a6 6 0 0 1-12 0V4zm0 2H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v5m-4 1h8" />
  </Icone>
);
export const IconeLocal = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Icone>
);
export const IconeWhatsApp = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path d="M4 17a10 10 0 1 1 3 3L2 22z" />
    <path
      fill="currentColor"
      stroke="none"
      d="M7 7q1-1 2 0l1.3 2.7-1.1 1.5q1 2.4 3.9 3.5l1.4-1.5 3 1.4q.7 2-1.9 3C12 19 3.6 11.2 7 7"
    />
  </Icone>
);
export const IconeInstagram = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4.3" />
    <circle cx="17.5" cy="6.7" r=".6" fill="currentColor" />
  </Icone>
);
export const IconeFacebook = (p: SVGProps<SVGSVGElement>) => (
  <Icone {...p}>
    <path
      fill="currentColor"
      stroke="none"
      d="M14 22v-9h3l.6-3.5H14V7q0-2 2-2h2V2.2L15 2q-5 0-5 5v2.5H7V13h3v9z"
    />
  </Icone>
);

/** Quadradinhos do tabuleiro que abrem os rótulos dourados ("Mineiros • Goiás"). */
export function Xadrezinho({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'h-4 w-6 bg-[conic-gradient(currentColor_25%,transparent_0_50%,currentColor_0_75%,transparent_0)] bg-[length:16px_16px]',
        className,
      )}
    />
  );
}
