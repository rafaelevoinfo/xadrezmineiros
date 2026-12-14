import type { Metadata } from 'next';
import { JogadoresAdmin, type LinhaJogador } from '@/components/admin/jogadores-admin';
import { formatarDataSemFuso } from '@/lib/datas';
import { Paginacao } from '@/components/admin/paginacao';
import { listarJogadores } from '@/lib/jogadores';
import { lerPagina } from '@/lib/paginacao';
import { valoresDoJogador } from '@/lib/perfil';
import { exigirAdminPagina } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Jogadores' };

export default async function PaginaJogadores({ searchParams }: PageProps<'/admin/jogadores'>) {
  await exigirAdminPagina('/admin/jogadores');
  const { q, pagina } = await searchParams;
  const termo = (typeof q === 'string' ? q : '').slice(0, 100);
  const resultado = await listarJogadores(termo, lerPagina(pagina));

  const linhas: LinhaJogador[] = resultado.itens.map((j) => ({
    id: j.id,
    valores: valoresDoJogador(j, j.nome),
    email: j.email ?? '',
    nascimento: j.dataNascimento ? formatarDataSemFuso(j.dataNascimento) : '',
    temConta: j.usuarioId !== null,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-10">
      <p className="text-xs font-medium tracking-wide text-destaque uppercase">Admin</p>
      <h1 className="mt-1 font-titulo text-3xl text-texto">Jogadores</h1>
      <p className="mt-2 mb-6 text-secundario">
        Cadastro completo, com dados privados (CPF, nascimento e e-mail) visíveis só para
        administradores.
      </p>
      <JogadoresAdmin jogadores={linhas} termo={termo} />
      <Paginacao
        pagina={resultado.pagina}
        totalPaginas={resultado.totalPaginas}
        total={resultado.total}
        caminho="/admin/jogadores"
        parametros={{ q: termo }}
        itens="jogadores"
      />
    </div>
  );
}
