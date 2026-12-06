'use client';

import { useState, useTransition } from 'react';
import { aoEnviar, Campo, CAMPO_INPUT, ErroFormulario } from '@/components/campos-jogador';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { traduzirErroAuth } from '@/lib/erros-auth';

export function FormularioRecuperarSenha() {
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function enviar(form: FormData) {
    setErro(null);
    iniciar(async () => {
      try {
        const { error } = await authClient.requestPasswordReset({
          email: String(form.get('email') ?? ''),
          redirectTo: '/redefinir-senha',
        });
        if (error) {
          setErro(traduzirErroAuth(error));
          return;
        }
        setEnviado(true);
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  return (
    <>
      {enviado ? (
        <p role="status" className="rounded-md bg-sucesso/10 px-3 py-3 text-sm text-texto">
          Se houver uma conta com esse e-mail, você vai receber um link para redefinir a senha. O
          link expira em 1 hora.
        </p>
      ) : (
        <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
          <ErroFormulario mensagem={erro} />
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
          <Button type="submit" size="lg" className="h-10" disabled={pendente}>
            {pendente ? 'Enviando…' : 'Enviar link'}
          </Button>
        </form>
      )}
    </>
  );
}
