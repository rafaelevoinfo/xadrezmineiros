'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { salvarJogadorAcao } from '@/app/actions/admin';
import {
  aoEnviar,
  Campo,
  CAMPO_INPUT,
  CamposJogador,
  ErroFormulario,
} from '@/components/campos-jogador';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ValoresJogador } from '@/lib/perfil';
import { useAcao } from './usar-acao';

type Props = {
  /** `null` cria um jogador novo. */
  jogadorId: string | null;
  valores?: Partial<ValoresJogador>;
  email?: string;
};

/** Botão + diálogo para criar ou editar um jogador (dados privados: só no admin). */
export function FormJogador({ jogadorId, valores, email }: Props) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { pendente, executar } = useAcao();
  const novo = jogadorId === null;

  function enviar(form: FormData) {
    setErro(null);
    executar(() => salvarJogadorAcao(jogadorId, form), {
      sucesso: novo ? 'Jogador criado.' : 'Jogador atualizado.',
      aoSucesso: () => setAberto(false),
      aoErro: (r) => {
        setErro(r.erro);
        return true;
      },
    });
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        if (pendente) return;
        setAberto(v);
        if (!v) setErro(null);
      }}
    >
      <DialogTrigger asChild>
        {novo ? (
          <Button>
            <PlusIcon aria-hidden /> Novo jogador
          </Button>
        ) : (
          <Button variant="outline" size="sm" aria-label={`Editar ${valores?.nome ?? 'jogador'}`}>
            <PencilIcon aria-hidden /> Editar
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-titulo text-lg">
            {novo ? 'Novo jogador' : 'Editar jogador'}
          </DialogTitle>
          <DialogDescription>
            Dados privados (CPF, nascimento e e-mail): só o admin vê.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={aoEnviar(enviar)} className="grid gap-4" noValidate={false}>
          <CamposJogador valores={valores} dicaCpf="Com ou sem pontuação; deve ser válido e único.">
            <Campo id="email" rotulo="E-mail (opcional)">
              <Input
                id="email"
                name="email"
                type="email"
                maxLength={191}
                autoComplete="off"
                defaultValue={email ?? ''}
                className={CAMPO_INPUT}
              />
            </Campo>
          </CamposJogador>
          <ErroFormulario mensagem={erro} />
          <Button type="submit" disabled={pendente}>
            {pendente ? 'Salvando…' : 'Salvar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
