'use client';

import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition, type ReactNode } from 'react';
import { toast } from 'sonner';
import { cancelar, fazerCheckin, inscrever } from '@/app/actions/inscricao';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type Props = {
  torneioId: string;
  logado: boolean;
  inscrito: boolean;
  /** O jogador da sessão já fez check-in. */
  meuCheckin: boolean;
  /** O admin liberou o check-in (torneio ainda não iniciado). */
  checkinLiberado: boolean;
  /** Status `CRIADO` e inscrições abertas. */
  inscricoesAbertas: boolean;
  /** Status `CRIADO`: ainda dá para cancelar. */
  naoIniciado: boolean;
  /** Limite de vagas atingido (o servidor confere de novo ao inscrever). */
  vagasEsgotadas: boolean;
  /** Texto livre do admin sobre como se inscrever (taxa, pagamento…). */
  infoInscricao: string | null;
  /** Regulamento já renderizado (Markdown) no servidor; com ele, a inscrição exige o aceite. */
  regulamento: ReactNode | null;
};

export function Inscricao({
  torneioId,
  logado,
  inscrito,
  meuCheckin,
  checkinLiberado,
  inscricoesAbertas,
  naoIniciado,
  vagasEsgotadas,
  infoInscricao,
  regulamento,
}: Props) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [leuRegulamento, setLeuRegulamento] = useState(false);
  const idAceite = useId();
  // Depois do login, volta direto para a seção de inscrição.
  const paginaLogin = `/entrar?voltar=${encodeURIComponent(`/torneios/${torneioId}#inscricao`)}`;
  const exigeAceite = regulamento !== null;

  function executar(acao: 'inscrever' | 'cancelar' | 'checkin' | 'desfazerCheckin') {
    iniciar(async () => {
      try {
        const r =
          acao === 'inscrever'
            ? await inscrever(torneioId, leuRegulamento)
            : acao === 'cancelar'
              ? await cancelar(torneioId)
              : await fazerCheckin(torneioId, acao === 'checkin');
        if (r.ok) {
          toast.success(
            {
              inscrever: 'Inscrição confirmada!',
              cancelar: 'Inscrição cancelada.',
              checkin: 'Check-in feito. Bom torneio!',
              desfazerCheckin: 'Check-in desfeito.',
            }[acao],
          );
          router.refresh();
          return;
        }
        if (r.codigo === 'PERFIL_INCOMPLETO') {
          toast.info(r.erro);
          router.push(
            `/perfil/completar?voltar=${encodeURIComponent(`/torneios/${torneioId}#inscricao`)}`,
          );
          return;
        }
        toast.error(r.erro);
      } catch (e) {
        avisarErroInesperado(e);
      }
    });
  }

  const info = infoInscricao && (
    <div className="max-w-3xl">
      <h2 className="font-titulo text-lg text-texto">Inscrição</h2>
      <p className="mt-1 whitespace-pre-line text-secundario">{infoInscricao}</p>
    </div>
  );
  const regulamentoRecolhido = regulamento && (
    <details className="max-w-3xl rounded-md border border-borda bg-superficie">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-texto">
        Regulamento
      </summary>
      <div className="border-t border-borda px-4 py-3">{regulamento}</div>
    </details>
  );

  if (inscrito) {
    return (
      <div className="grid gap-4">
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
        {naoIniciado && checkinLiberado && (
          <div
            className={cn(
              'max-w-3xl rounded-md border px-4 py-3',
              meuCheckin ? 'border-sucesso/40 bg-sucesso/5' : 'border-destaque bg-destaque/10',
            )}
          >
            {meuCheckin ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium text-sucesso">
                  <CheckCircle2 className="size-5" aria-hidden />
                  Check-in feito
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pendente}
                  onClick={() => executar('desfazerCheckin')}
                >
                  Desfazer
                </Button>
              </div>
            ) : (
              <div className="grid gap-3">
                <p className="text-texto">
                  <strong>Check-in liberado.</strong> Confirme sua presença: só quem fizer check-in
                  entra no emparceiramento.
                </p>
                <Button
                  size="lg"
                  className="w-fit px-4"
                  disabled={pendente}
                  onClick={() => executar('checkin')}
                >
                  {pendente ? 'Confirmando…' : 'Fazer check-in'}
                </Button>
              </div>
            )}
          </div>
        )}
        {naoIniciado && info}
        {regulamentoRecolhido}
      </div>
    );
  }

  if (!inscricoesAbertas) return regulamentoRecolhido || null;

  if (vagasEsgotadas) {
    return (
      <div className="grid gap-4">
        <p className="w-fit rounded-sm bg-destructive/10 px-2 py-1 text-sm font-medium text-destructive">
          Vagas esgotadas
        </p>
        {regulamentoRecolhido}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {info}
      {regulamento && (
        <section aria-labelledby={`${idAceite}-titulo`} className="max-w-3xl">
          <h2 id={`${idAceite}-titulo`} className="font-titulo text-lg text-texto">
            Regulamento
          </h2>
          <div
            tabIndex={0}
            className="mt-2 max-h-96 overflow-y-auto rounded-md border border-borda bg-superficie px-4 py-3"
          >
            {regulamento}
          </div>
          {logado && (
            <div className="mt-3 flex items-center gap-2">
              <Checkbox
                id={idAceite}
                checked={leuRegulamento}
                onCheckedChange={(v) => setLeuRegulamento(v === true)}
              />
              <Label htmlFor={idAceite}>Eu li o regulamento</Label>
            </div>
          )}
        </section>
      )}
      {logado ? (
        <Button
          size="lg"
          className="w-fit px-4"
          disabled={pendente || (exigeAceite && !leuRegulamento)}
          onClick={() => executar('inscrever')}
        >
          {pendente ? 'Inscrevendo…' : 'Inscrever-me'}
        </Button>
      ) : (
        <Button asChild size="lg" className="w-fit px-4">
          <Link href={paginaLogin}>Inscrever-me</Link>
        </Button>
      )}
    </div>
  );
}
