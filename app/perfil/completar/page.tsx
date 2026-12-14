import type { Metadata } from 'next';
import { FormularioPerfil } from '@/components/formulario-perfil';
import { PainelConta } from '@/components/painel-conta';
import { valoresDoJogador } from '@/lib/perfil';
import { destinoSeguro } from '@/lib/redirecionamento';
import { exigirSessao } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Completar perfil' };

export default async function CompletarPerfil({ searchParams }: PageProps<'/perfil/completar'>) {
  const sessao = await exigirSessao();
  const { voltar: v } = await searchParams;
  const voltar = destinoSeguro(Array.isArray(v) ? v[0] : v);

  return (
    <PainelConta
      largo
      titulo="Complete seu perfil"
      descricao="Para se inscrever nos torneios precisamos de mais alguns dados. Além do nome, são obrigatórios o sexo e a data de nascimento."
    >
      <FormularioPerfil
        valores={valoresDoJogador(sessao.jogador, sessao.usuario.nome)}
        destino={voltar}
        textoBotao="Salvar e continuar"
      />
    </PainelConta>
  );
}
