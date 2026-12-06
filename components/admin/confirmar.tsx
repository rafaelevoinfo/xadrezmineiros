'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ResultadoAcao } from '@/lib/erros';
import { useAcao } from './usar-acao';

type Props = {
  /** Texto do botão que abre a confirmação. */
  rotulo: string;
  titulo: string;
  descricao: React.ReactNode;
  rotuloConfirmar: string;
  rotuloPendente: string;
  acao: () => Promise<ResultadoAcao<unknown>>;
  sucesso?: string;
  aoSucesso?: () => void;
  destrutivo?: boolean;
  variante?: React.ComponentProps<typeof Button>['variant'];
  tamanho?: React.ComponentProps<typeof Button>['size'];
  desabilitado?: boolean;
  className?: string;
};

/** Botão que abre um diálogo de confirmação e executa a action (desabilitado enquanto pendente). */
export function Confirmar({
  rotulo,
  titulo,
  descricao,
  rotuloConfirmar,
  rotuloPendente,
  acao,
  sucesso,
  aoSucesso,
  destrutivo,
  variante = 'default',
  tamanho = 'lg',
  desabilitado,
  className,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const { pendente, executar } = useAcao();

  function confirmar() {
    executar(acao, {
      sucesso,
      aoSucesso: () => {
        setAberto(false);
        aoSucesso?.();
      },
      aoErro: () => {
        setAberto(false);
      },
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
      <DialogTrigger asChild>
        <Button
          variant={variante}
          size={tamanho}
          disabled={desabilitado || pendente}
          className={className}
        >
          {pendente ? rotuloPendente : rotulo}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={!pendente}>
        <DialogHeader>
          <DialogTitle className="font-titulo text-lg">{titulo}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-2 text-sm text-secundario">{descricao}</div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pendente}>
              Cancelar
            </Button>
          </DialogClose>
          <Button
            className={destrutivo ? 'bg-destructive text-white hover:bg-destructive/90' : undefined}
            disabled={pendente}
            onClick={confirmar}
          >
            {pendente ? rotuloPendente : rotuloConfirmar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
