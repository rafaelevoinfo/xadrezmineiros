'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { salvarPerfil } from '@/app/actions/conta';
import { aoEnviar, CamposJogador, ErroFormulario } from '@/components/campos-jogador';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import type { ValoresJogador } from '@/lib/perfil';

type Props = {
  valores: ValoresJogador;
  /** Para onde ir depois de salvar (já sanitizado). Sem destino, fica na página. */
  destino?: string;
  textoBotao?: string;
};

export function FormularioPerfil({ valores, destino, textoBotao = 'Salvar' }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function enviar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      try {
        const r = await salvarPerfil(form);
        if (!r.ok) {
          setErro(r.erro);
          return;
        }
        if (r.dados.aviso) toast.warning(r.dados.aviso, { duration: Infinity, closeButton: true });
        else toast.success('Dados salvos.');
        if (destino) router.push(destino);
        router.refresh();
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  return (
    <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
      <ErroFormulario mensagem={erro} />
      <CamposJogador valores={valores} />
      <Button type="submit" size="lg" className="mt-2 h-10 sm:w-fit sm:px-6" disabled={pendente}>
        {pendente ? 'Salvando…' : textoBotao}
      </Button>
    </form>
  );
}
