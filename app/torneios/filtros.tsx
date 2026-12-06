'use client';

import { SearchIcon } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const ATRASO_BUSCA_MS = 350;

type Props = { busca: string; finalizados: boolean };

/** Busca por nome (com debounce, refletida em `?busca=`) e "Mostrar finalizados". */
export function FiltrosTorneios({ busca, finalizados }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(busca);
  const [, iniciar] = useTransition();

  function navegar(novaBusca: string, comFinalizados: boolean) {
    const params = new URLSearchParams();
    if (novaBusca.trim()) params.set('busca', novaBusca.trim());
    if (comFinalizados) params.set('finalizados', '1');
    const qs = params.toString();
    iniciar(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  useEffect(() => {
    if (texto.trim() === busca.trim()) return;
    const t = setTimeout(() => navegar(texto, finalizados), ATRASO_BUSCA_MS);
    return () => clearTimeout(t);
    // `navegar` muda a cada render; o efeito só deve reagir ao texto digitado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-sm">
        <Label htmlFor="busca" className="sr-only">
          Buscar torneio pelo nome
        </Label>
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-secundario"
          aria-hidden
        />
        <Input
          id="busca"
          type="search"
          placeholder="Buscar pelo nome…"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="h-10 bg-superficie pl-8"
        />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="finalizados"
          checked={finalizados}
          onCheckedChange={(v) => navegar(texto, v === true)}
        />
        <Label htmlFor="finalizados" className="cursor-pointer">
          Mostrar finalizados
        </Label>
      </div>
    </div>
  );
}
