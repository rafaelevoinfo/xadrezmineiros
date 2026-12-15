'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ValoresJogador } from '@/lib/perfil';
import { cn } from '@/lib/utils';

export const CAMPO_INPUT = 'h-10 bg-white/70';

export function Campo({
  id,
  rotulo,
  dica,
  className,
  children,
}: {
  id: string;
  rotulo: string;
  dica?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {dica && (
        <p id={`${id}-dica`} className="text-xs text-secundario">
          {dica}
        </p>
      )}
    </div>
  );
}

/** Mensagem de erro de formulário (anunciada por leitores de tela). */
export function ErroFormulario({ mensagem }: { mensagem: string | null }) {
  if (!mensagem) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {mensagem}
    </p>
  );
}

/**
 * Campos do jogador (nome, sexo, rating, nascimento, CPF, telefone, cidade). `children` entra entre o sexo e o
 * rating (o cadastro põe e-mail e senha ali).
 */
export function CamposJogador({
  valores,
  dicaCpf = 'Ajuda o organizador a encontrar seu histórico.',
  children,
}: {
  valores?: Partial<ValoresJogador>;
  /** Texto de ajuda do CPF (o admin usa outro). */
  dicaCpf?: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <Campo id="nome" rotulo="Nome">
        <Input
          id="nome"
          name="nome"
          required
          maxLength={191}
          autoComplete="name"
          defaultValue={valores?.nome ?? ''}
          className={CAMPO_INPUT}
        />
      </Campo>
      <Campo id="sexo" rotulo="Sexo">
        <Select name="sexo" required defaultValue={valores?.sexo ?? undefined}>
          <SelectTrigger id="sexo" className={cn(CAMPO_INPUT, 'w-full')}>
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="M">Masculino</SelectItem>
            <SelectItem value="F">Feminino</SelectItem>
          </SelectContent>
        </Select>
      </Campo>
      {children}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="rating" rotulo="Rating (opcional)">
          <Input
            id="rating"
            name="rating"
            type="number"
            inputMode="numeric"
            min={0}
            max={4000}
            step={1}
            defaultValue={valores?.rating ?? ''}
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="dataNascimento" rotulo="Nascimento">
          <Input
            id="dataNascimento"
            name="dataNascimento"
            type="date"
            required
            autoComplete="bday"
            defaultValue={valores?.dataNascimento ?? ''}
            className={CAMPO_INPUT}
          />
        </Campo>
      </div>
      <Campo id="cpf" rotulo="CPF (opcional)" dica={dicaCpf}>
        <Input
          id="cpf"
          name="cpf"
          inputMode="numeric"
          maxLength={14}
          placeholder="000.000.000-00"
          aria-describedby="cpf-dica"
          defaultValue={valores?.cpf ?? ''}
          className={CAMPO_INPUT}
        />
      </Campo>
      <Campo id="telefone" rotulo="Telefone (opcional)" dica="Com DDD.">
        <Input
          id="telefone"
          name="telefone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          maxLength={20}
          placeholder="(64) 99999-9999"
          aria-describedby="telefone-dica"
          defaultValue={valores?.telefone ?? ''}
          className={CAMPO_INPUT}
        />
      </Campo>
      <Campo id="cidade" rotulo="Cidade (opcional)">
        <Input
          id="cidade"
          name="cidade"
          autoComplete="address-level2"
          maxLength={100}
          placeholder="Ex.: Rio Verde - GO"
          defaultValue={valores?.cidade ?? ''}
          className={CAMPO_INPUT}
        />
      </Campo>
    </>
  );
}

/**
 * `onSubmit` que entrega o `FormData` sem usar `<form action>`: a action do React limpa os campos
 * ao terminar, e num erro o usuário perderia o que digitou.
 */
export function aoEnviar(fn: (form: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    fn(new FormData(e.currentTarget));
  };
}
