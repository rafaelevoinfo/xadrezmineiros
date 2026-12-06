import Image from 'next/image';
import { cn } from '@/lib/utils';

// public/logo.png já é o recorte da área útil do brasão (984 × 603)
const LARGURA = 984;
const ALTURA = 603;

type Props = {
  tamanho?: 'sm' | 'lg';
  className?: string;
};

/** Brasão do XadrezMineiros. `sm`: 40px de altura (cabeçalho); `lg`: destaque da página inicial. */
export function Logo({ tamanho = 'sm', className }: Props) {
  return (
    <Image
      src="/logo.png"
      alt="XadrezMineiros"
      width={LARGURA}
      height={ALTURA}
      priority
      sizes={tamanho === 'sm' ? '66px' : '(max-width: 640px) 90vw, 480px'}
      className={cn(
        tamanho === 'sm' ? 'h-10 w-auto' : 'h-auto w-full max-w-[min(90vw,480px)]',
        className,
      )}
    />
  );
}
