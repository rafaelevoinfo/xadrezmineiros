import type { Metadata } from 'next';
import { Busca } from '@/components/admin/busca';
import { Paginacao } from '@/components/admin/paginacao';
import { UsuariosAdmin } from '@/components/admin/usuarios-admin';
import { lerPagina } from '@/lib/paginacao';
import { exigirAdminPagina } from '@/lib/sessao';
import { listarUsuarios } from '@/lib/usuarios';

export const metadata: Metadata = { title: 'Usuários' };

export default async function PaginaUsuarios({ searchParams }: PageProps<'/admin/usuarios'>) {
  const sessao = await exigirAdminPagina('/admin/usuarios');
  const { q, pagina } = await searchParams;
  const termo = (typeof q === 'string' ? q : '').slice(0, 100);
  const resultado = await listarUsuarios(lerPagina(pagina), termo);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-10">
      <p className="text-xs font-medium tracking-wide text-destaque uppercase">Admin</p>
      <h1 className="mt-1 font-titulo text-3xl text-texto">Usuários</h1>
      <p className="mt-2 mb-6 text-secundario">
        Contas cadastradas: papéis, redefinição de senha e vínculo com jogadores antigos.
      </p>
      <Busca termo={termo} rotulo="Buscar usuário" className="mb-4" />
      <UsuariosAdmin
        termo={termo}
        meuId={sessao.usuario.id}
        usuarios={resultado.itens.map((u) => ({
          id: u.id,
          nome: u.name,
          email: u.email,
          admin: u.role === 'ADMIN',
          jogador: u.jogador,
        }))}
      />
      <Paginacao
        pagina={resultado.pagina}
        totalPaginas={resultado.totalPaginas}
        total={resultado.total}
        caminho="/admin/usuarios"
        parametros={{ q: termo }}
        itens="usuários"
      />
    </div>
  );
}
