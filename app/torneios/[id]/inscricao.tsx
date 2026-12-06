'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { cancelar, inscrever } from '@/app/actions/inscricao';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';

type Props = {
  torneioId: string;
  logado: boolean;
  inscrito: boolean;
  /** Status `CRIADO` e inscrições abertas. */
  inscricoesAbertas: boolean;
  /** Status `CRIADO`: ainda dá para cancelar. */
  naoIniciado: boolean;
};

export function Inscricao({ torneioId, logado, inscrito, inscricoesAbertas, naoIniciado }: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const caminho = `/torneios/${torneioId}`;

  function executar(acao: 'inscrever' | 'cancelar') {
    iniciar(async () => {
      try {
        const r = acao === 'inscrever' ? await inscrever(torneioId) : await cancelar(torneioId);
        if (r.ok) {
          toast.success(acao === 'inscrever' ? 'Inscrição confirmada!' : 'Inscrição cancelada.');
          router.refresh();
          return;
        }
        if (r.codigo === 'PERFIL_INCOMPLETO') {
          toast.info(r.erro);
          router.push(`/perfil/completar?voltar=${encodeURIComponent(caminho)}`);
          return;
        }
        toast.error(r.erro);
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  if (!logado) {
    if (!inscricoesAbertas) return null;
    return (
      <p className="text-sm text-secundario">
        <Link
          href={`/entrar?voltar=${encodeURIComponent(caminho)}`}
          className="font-medium text-destaque hover:underline"
        >
          Entre
        </Link>{' '}
        para se inscrever.
      </p>
    );
  }

  if (inscrito) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-sm bg-sucesso/10 px-2 py-1 text-sm font-medium text-sucesso">
          Você está inscrito
        </span>
        {naoIniciado && (
          <Button
            variant="outline"
            size="lg"
            disabled={pendente}
            onClick={() => executar('cancelar')}
          >
            {pendente ? 'Cancelando…' : 'Cancelar inscrição'}
          </Button>
        )}
      </div>
    );
  }

  if (!inscricoesAbertas) return null;
  return (
    <Button size="lg" className="px-4" disabled={pendente} onClick={() => executar('inscrever')}>
      {pendente ? 'Inscrevendo…' : 'Inscrever-me'}
    </Button>
  );
}
