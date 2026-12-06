'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

/** Encerra a sessão e volta para o início. */
export function useSair() {
  const router = useRouter();
  const [saindo, iniciar] = useTransition();
  const sair = () =>
    iniciar(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error('Não foi possível sair. Tente novamente.');
        return;
      }
      router.push('/');
      router.refresh();
    });
  return { sair, saindo };
}

export function BotaoSair({ className }: { className?: string }) {
  const { sair, saindo } = useSair();
  return (
    <button type="button" onClick={sair} disabled={saindo} className={cn(className)}>
      {saindo ? 'Saindo…' : 'Sair'}
    </button>
  );
}
