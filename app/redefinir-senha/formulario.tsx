'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { aoEnviar, Campo, CAMPO_INPUT, ErroFormulario } from '@/components/campos-jogador';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { traduzirErroAuth } from '@/lib/erros-auth';

export function FormularioRedefinirSenha({ token }: { token: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function enviar(form: FormData) {
    setErro(null);
    const senha = String(form.get('senha') ?? '');
    if (senha !== String(form.get('confirmacao') ?? '')) {
      setErro('As senhas não conferem.');
      return;
    }
    iniciar(async () => {
      try {
        const { error } = await authClient.resetPassword({ newPassword: senha, token });
        if (error) {
          setErro(traduzirErroAuth(error));
          return;
        }
        toast.success('Senha redefinida. Entre com a nova senha.');
        router.push('/entrar');
        router.refresh();
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  return (
    <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
      <ErroFormulario mensagem={erro} />
      <Campo id="senha" rotulo="Nova senha" dica="Mínimo de 8 caracteres.">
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
      <Campo id="confirmacao" rotulo="Repita a nova senha">
        <Input
          id="confirmacao"
          name="confirmacao"
          type="password"
          required
          minLength={8}
          maxLength={128}
          autoComplete="new-password"
          className={CAMPO_INPUT}
        />
      </Campo>
      <Button type="submit" size="lg" className="h-10" disabled={pendente}>
        {pendente ? 'Salvando…' : 'Redefinir senha'}
      </Button>
    </form>
  );
}
