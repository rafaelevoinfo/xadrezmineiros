import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormTorneio } from '@/components/admin/form-torneio';
import { paraDataHoraLocal } from '@/lib/datas';
import { prisma } from '@/lib/db';
import { exigirAdminPagina } from '@/lib/sessao';

export const metadata: Metadata = { title: 'Editar torneio' };

export default async function EditarTorneio({ params }: PageProps<'/admin/torneios/[id]/editar'>) {
  const { id } = await params;
  await exigirAdminPagina(`/admin/torneios/${id}/editar`);
  const t = await prisma.torneio.findUnique({ where: { id } });
  if (!t) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8 pb-16 sm:pt-10">
      <Link href={`/admin/torneios/${t.id}`} className="text-sm text-destaque hover:underline">
        ← Voltar ao gerenciamento
      </Link>
      <h1 className="mt-2 font-titulo text-3xl break-words text-texto">Editar torneio</h1>
      <div className="mt-6 rounded-md border border-borda bg-superficie p-4 sm:p-6">
        <FormTorneio
          destino={`/admin/torneios/${t.id}`}
          valores={{
            id: t.id,
            nome: t.nome,
            descricao: t.descricao,
            local: t.local,
            inscricao: t.inscricao,
            regulamento: t.regulamento,
            tipo: t.tipo,
            qtdeRodadas: t.qtdeRodadas,
            ritmo: t.ritmo,
            dataInicio: paraDataHoraLocal(t.dataInicio),
            inscricoesAbertas: t.inscricoesAbertas,
            classificacaoPublica: t.classificacaoPublica,
            limiteVagas: t.limiteVagas,
            iniciado: t.status !== 'CRIADO',
          }}
        />
      </div>
    </div>
  );
}
