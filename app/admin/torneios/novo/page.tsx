import type { Metadata } from 'next';
import { FormTorneio } from '@/components/admin/form-torneio';
import { exigirAdminPagina } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Novo torneio' };

export default async function NovoTorneio() {
  await exigirAdminPagina('/admin/torneios/novo');

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:pt-10">
      <p className="text-xs font-medium tracking-wide text-destaque uppercase">Admin</p>
      <h1 className="mt-1 font-titulo text-3xl text-texto">Novo torneio</h1>
      <p className="mt-2 text-secundario">
        Depois de criar, inscreva os jogadores e inicie o torneio na tela de gerenciamento.
      </p>
      <div className="mt-6 rounded-md border border-borda bg-superficie p-4 sm:p-6">
        <FormTorneio />
      </div>
    </div>
  );
}
