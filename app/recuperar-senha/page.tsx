import type { Metadata } from 'next';
import Link from 'next/link';
import { LINK_CONTA, PainelConta } from '@/components/painel-conta';
import { FormularioRecuperarSenha } from './formulario';

export const metadata: Metadata = { title: 'Recuperar senha' };

export default function RecuperarSenha() {
  return (
    <PainelConta
      titulo="Recuperar senha"
      descricao="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha."
    >
      <FormularioRecuperarSenha />
      <p className="mt-6 border-t border-borda pt-5 text-sm text-secundario">
        <Link href="/entrar" className={LINK_CONTA}>
          Voltar para entrar
        </Link>
      </p>
    </PainelConta>
  );
}
