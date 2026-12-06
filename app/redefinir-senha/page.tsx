import type { Metadata } from 'next';
import Link from 'next/link';
import { LINK_CONTA, PainelConta } from '@/components/painel-conta';
import { FormularioRedefinirSenha } from './formulario';

export const metadata: Metadata = { title: 'Redefinir senha' };

export default async function RedefinirSenha({ searchParams }: PageProps<'/redefinir-senha'>) {
  const sp = await searchParams;
  const token = typeof sp.token === 'string' ? sp.token : '';
  // O Better Auth manda `?error=INVALID_TOKEN` quando o link é inválido ou expirou.
  const valido = token !== '' && !sp.error;

  return (
    <PainelConta titulo="Redefinir senha">
      {valido ? (
        <FormularioRedefinirSenha token={token} />
      ) : (
        <p role="alert" className="text-sm text-texto">
          O link de redefinição é inválido ou expirou.{' '}
          <Link href="/recuperar-senha" className={LINK_CONTA}>
            Peça um novo link
          </Link>
          .
        </p>
      )}
      <p className="mt-6 border-t border-borda pt-5 text-sm text-secundario">
        <Link href="/entrar" className={LINK_CONTA}>
          Voltar para entrar
        </Link>
      </p>
    </PainelConta>
  );
}
