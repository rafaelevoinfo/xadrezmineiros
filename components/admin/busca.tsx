import { SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Busca por `?q=` (GET): uma busca nova volta à página 1. */
export function Busca({
  termo,
  rotulo,
  placeholder = 'Buscar por nome ou e-mail',
  className,
}: {
  termo: string;
  rotulo: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <form
      role="search"
      className={cn('flex min-w-0 basis-full gap-2 sm:max-w-md sm:flex-1 sm:basis-auto', className)}
    >
      <div className="relative min-w-0 flex-1">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secundario"
          aria-hidden
        />
        <Input
          name="q"
          type="search"
          defaultValue={termo}
          placeholder={placeholder}
          aria-label={rotulo}
          className="h-10 bg-white/70 pl-9"
        />
      </div>
      <Button type="submit" variant="outline" className="h-10">
        Buscar
      </Button>
    </form>
  );
}
