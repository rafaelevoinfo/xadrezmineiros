import { redirect } from 'next/navigation';
import { destinoSeguro } from '@/lib/redirecionamento';
import { obterSessao } from '@/lib/sessao';

/** Destino depois do login (e-mail ou Google): perfil sem sexo vai completar o cadastro. */
export default async function AposLogin({ searchParams }: PageProps<'/apos-login'>) {
  const { voltar: v } = await searchParams;
  const voltar = destinoSeguro(Array.isArray(v) ? v[0] : v);
  const sessao = await obterSessao();
  if (!sessao) redirect('/entrar');
  if (sessao.jogador?.sexo == null) {
    redirect(
      voltar === '/'
        ? '/perfil/completar'
        : `/perfil/completar?voltar=${encodeURIComponent(voltar)}`,
    );
  }
  redirect(voltar);
}
