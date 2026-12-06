import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LINK_CONTA, PainelConta } from '@/components/painel-conta';
import { googleHabilitado } from '@/lib/auth';
import { traduzirErroOAuth } from '@/lib/erros-auth';
import { destinoSeguro } from '@/lib/redirecionamento';
import { obterSessao } from '@/lib/sessao';
import { FormularioEntrar } from './formulario';

export const metadata: Metadata = { title: 'Entrar' };

function primeiro(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function Entrar({ searchParams }: PageProps<'/entrar'>) {
  const sp = await searchParams;
  const voltar = destinoSeguro(primeiro(sp.voltar));
  if (await obterSessao()) redirect(voltar);

  // `?error=` vem do Better Auth no retorno do login social (errorCallbackURL).
  const erro = traduzirErroOAuth(primeiro(sp.error));
  const comVoltar = (caminho: string) =>
    voltar === '/' ? caminho : `${caminho}?voltar=${encodeURIComponent(voltar)}`;

  return (
    <PainelConta titulo="Entrar" descricao="Acesse sua conta para se inscrever nos torneios.">
      <FormularioEntrar googleHabilitado={googleHabilitado} voltar={voltar} erroInicial={erro} />
      <div className="mt-6 grid gap-2 border-t border-borda pt-5 text-sm text-secundario">
        <p>
          Ainda não tem conta?{' '}
          <Link href={comVoltar('/criar-conta')} className={LINK_CONTA}>
            Criar conta
          </Link>
        </p>
        <p>
          <Link href="/recuperar-senha" className={LINK_CONTA}>
            Esqueci minha senha
          </Link>
        </p>
      </div>
    </PainelConta>
  );
}
