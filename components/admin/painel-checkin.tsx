'use client';

import { liberarCheckinAcao } from '@/app/actions/torneio';
import { Confirmar } from './confirmar';

type Props = {
  torneioId: string;
  checkinLiberado: boolean;
  inscritos: number;
  comCheckin: number;
};

/** Liberar o check-in (antes do início) ou, já liberado, quantos confirmaram presença. */
export function PainelCheckin({ torneioId, checkinLiberado, inscritos, comCheckin }: Props) {
  if (!checkinLiberado) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-borda bg-superficie px-4 py-3">
        <p className="min-w-0 flex-1 basis-64 text-sm text-secundario">
          Os inscritos confirmam presença no check-in; só quem fizer check-in entra no
          emparceiramento.
        </p>
        <Confirmar
          rotulo="Liberar check-in"
          rotuloPendente="Liberando…"
          titulo="Liberar o check-in?"
          descricao={
            <>
              <p>
                Os inscritos passam a ver o botão &quot;Fazer check-in&quot; na página do torneio.
                Você também pode marcar a presença de cada um aqui.
              </p>
              <p>Ao iniciar, quem não tiver feito check-in fica como ausente.</p>
            </>
          }
          rotuloConfirmar="Liberar"
          acao={() => liberarCheckinAcao(torneioId)}
          sucesso="Check-in liberado."
          className="px-4"
        />
      </div>
    );
  }
  return (
    <p className="rounded-md border border-sucesso/40 bg-sucesso/5 px-4 py-3 text-sm text-texto">
      <strong>Check-in liberado:</strong> {comCheckin} de {inscritos}{' '}
      {inscritos === 1 ? 'inscrito confirmou' : 'inscritos confirmaram'} presença.
    </p>
  );
}
