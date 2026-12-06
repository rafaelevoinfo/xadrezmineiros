import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LINK_CONTA, PainelConta } from '@/components/painel-conta';
import { destinoSeguro } from '@/lib/redirecionamento';
import { obterSessao } from '@/lib/sessao';
import { FormularioCriarConta } from './formulario';

export const metadata: Metadata = { title: 'Criar conta' };

export default async function CriarConta({ searchParams }: PageProps<'/criar-conta'>) {
  const { voltar: v } = await searchParams;
  const voltar = destinoSeguro(Array.isArray(v) ? v[0] : v);
  if (await obterSessao()) redirect(voltar);

  const entrar = voltar === '/' ? '/entrar' : `/entrar?voltar=${encodeURIComponent(voltar)}`;
  return (
    <PainelConta
      largo
      titulo="Criar conta"
      descricao="Com uma conta você se inscreve nos torneios e acompanha seu histórico."
    >
      <FormularioCriarConta voltar={voltar} />
      <p className="mt-6 border-t border-borda pt-5 text-sm text-secundario">
        Já tem conta?{' '}
        <Link href={entrar} className={LINK_CONTA}>
          Entrar
        </Link>
      </p>
    </PainelConta>
  );
}
