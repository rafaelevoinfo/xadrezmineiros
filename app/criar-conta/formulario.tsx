'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { criarConta } from '@/app/actions/conta';
import {
  aoEnviar,
  Campo,
  CAMPO_INPUT,
  CamposJogador,
  ErroFormulario,
} from '@/components/campos-jogador';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** `voltar` já vem sanitizado do servidor. */
export function FormularioCriarConta({ voltar }: { voltar: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function enviar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      try {
        const r = await criarConta(form);
        if (r.ok) {
          // O aviso fica aberto (duração infinita) e acompanha a navegação para `voltar`.
          if (r.dados.aviso) {
            toast.warning(r.dados.aviso, { duration: Infinity, closeButton: true });
          } else {
            toast.success('Conta criada. Bem-vindo!');
          }
          router.push(voltar);
          router.refresh();
          return;
        }
        if (r.codigo === 'CADASTRO_INCOMPLETO') {
          // A conta existe e o usuário já está logado: segue para completar o perfil.
          toast.error(r.erro, { duration: Infinity, closeButton: true });
          router.push(`/perfil/completar?voltar=${encodeURIComponent(voltar)}`);
          router.refresh();
          return;
        }
        setErro(r.erro);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  return (
    <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
      <ErroFormulario mensagem={erro} />
      <CamposJogador>
        <Campo id="email" rotulo="E-mail">
          <Input
            id="email"
            name="email"
            type="email"
            required
            maxLength={191}
            autoComplete="email"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="senha" rotulo="Senha" dica="Mínimo de 8 caracteres.">
          <Input
            id="senha"
            name="senha"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            aria-describedby="senha-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
      </CamposJogador>
      <Button type="submit" size="lg" className="mt-2 h-10" disabled={pendente}>
        {pendente ? 'Criando conta…' : 'Criar conta'}
      </Button>
    </form>
  );
}
