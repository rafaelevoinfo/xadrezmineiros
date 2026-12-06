'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type Aba = { valor: string; rotulo: string; conteudo: React.ReactNode };

const ABA =
  'h-auto flex-none px-3 py-1.5 data-active:bg-superficie data-active:text-texto data-active:shadow-sm';

/** Abas da tela de gerenciamento; a aba ativa fica na URL (`?aba=`) para sobreviver a recargas. */
export function AbasTorneio({ abas, padrao }: { abas: Aba[]; padrao: string }) {
  const params = useSearchParams();
  const caminho = usePathname();
  const pedida = params.get('aba');
  const valor = abas.some((a) => a.valor === pedida) ? (pedida as string) : padrao;

  function trocar(v: string) {
    const novos = new URLSearchParams(params.toString());
    novos.set('aba', v);
    window.history.replaceState(null, '', `${caminho}?${novos.toString()}`);
  }

  return (
    <Tabs value={valor} onValueChange={trocar} className="mt-6 gap-4">
      <TabsList className="h-auto w-full justify-start overflow-x-auto overflow-y-hidden bg-borda/50 sm:w-fit">
        {abas.map((a) => (
          <TabsTrigger key={a.valor} value={a.valor} className={ABA}>
            {a.rotulo}
          </TabsTrigger>
        ))}
      </TabsList>
      {abas.map((a) => (
        <TabsContent key={a.valor} value={a.valor}>
          {a.conteudo}
        </TabsContent>
      ))}
    </Tabs>
  );
}
