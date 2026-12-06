'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { aoEnviar, Campo, CAMPO_INPUT, ErroFormulario } from '@/components/campos-jogador';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { traduzirErroAuth } from '@/lib/erros-auth';

type Props = {
  googleHabilitado: boolean;
  /** Já sanitizado no servidor. */
  voltar: string;
  erroInicial: string | null;
};

export function FormularioEntrar({ googleHabilitado, voltar, erroInicial }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(erroInicial);
  const [pendente, iniciar] = useTransition();
  const aposLogin =
    voltar === '/' ? '/apos-login' : `/apos-login?voltar=${encodeURIComponent(voltar)}`;

  function entrar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      try {
        const { error } = await authClient.signIn.email({
          email: String(form.get('email') ?? ''),
          password: String(form.get('senha') ?? ''),
        });
        if (error) {
          setErro(traduzirErroAuth(error));
          return;
        }
        router.push(aposLogin);
        router.refresh();
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  function entrarComGoogle() {
    setErro(null);
    iniciar(async () => {
      try {
        const { error } = await authClient.signIn.social({
          provider: 'google',
          callbackURL: aposLogin,
          newUserCallbackURL: aposLogin,
          errorCallbackURL: '/entrar',
        });
        if (error) setErro(traduzirErroAuth(error));
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  return (
    <div className="grid gap-5">
      <ErroFormulario mensagem={erro} />
      <form onSubmit={aoEnviar(entrar)} className="grid gap-4">
        <Campo id="email" rotulo="E-mail">
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="senha" rotulo="Senha">
          <Input
            id="senha"
            name="senha"
            type="password"
            required
            autoComplete="current-password"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Button type="submit" size="lg" className="h-10" disabled={pendente}>
          {pendente ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>

      {googleHabilitado && (
        <>
          <div className="flex items-center gap-3 text-xs text-secundario" aria-hidden>
            <span className="h-px flex-1 bg-borda" />
            ou
            <span className="h-px flex-1 bg-borda" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-10"
            disabled={pendente}
            onClick={entrarComGoogle}
          >
            Entrar com Google
          </Button>
        </>
      )}
    </div>
  );
}
