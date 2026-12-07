'use client';

import { useRouter } from 'next/navigation';
import { excluirTorneioAcao, iniciarTorneioAcao } from '@/app/actions/torneio';
import { Confirmar } from './confirmar';
import { PainelCheckin } from './painel-checkin';

type Props = {
  torneioId: string;
  nome: string;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  qtdeRodadas: number;
  inscritos: number;
  checkinLiberado: boolean;
  /** Inscritos com check-in: são eles que entram no emparceiramento. */
  comCheckin: number;
};

/** "Iniciar torneio" e "Excluir" (só para torneio ainda não iniciado). */
export function AcoesTorneio({
  torneioId,
  nome,
  tipo,
  qtdeRodadas,
  inscritos,
  checkinLiberado,
  comCheckin,
}: Props) {
  const router = useRouter();
  const suico = tipo === 'SUICO';
  const ausentes = inscritos - comCheckin;
  const podeIniciar = checkinLiberado && comCheckin >= 2;

  return (
    <div className="grid gap-3">
      <PainelCheckin
        torneioId={torneioId}
        checkinLiberado={checkinLiberado}
        inscritos={inscritos}
        comCheckin={comCheckin}
      />
      {!podeIniciar && (
        <p className="text-xs text-secundario">
          {checkinLiberado
            ? 'Para iniciar, ao menos 2 jogadores precisam ter feito check-in.'
            : 'Para iniciar, libere o check-in.'}
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Confirmar
          desabilitado={!podeIniciar}
          rotulo="Iniciar torneio"
          rotuloPendente="Iniciando…"
          titulo="Iniciar o torneio?"
          descricao={
            <>
              <p>
                A rodada 1 será emparceirada com os {comCheckin} jogadores com check-in e as
                inscrições serão fechadas.
              </p>
              {ausentes > 0 && (
                <p className="font-medium text-texto">
                  {ausentes === 1
                    ? '1 inscrito sem check-in ficará como ausente.'
                    : `${ausentes} inscritos sem check-in ficarão como ausentes.`}{' '}
                  {suico && 'Se chegarem depois, inclua-os como atrasados.'}
                </p>
              )}
              <p>
                Depois disso não dá para mudar tipo, {suico ? 'rodadas' : 'turnos'}, ritmo, data nem
                os ratings de inscrição.{' '}
                {suico
                  ? 'Novos jogadores só entram como atrasados.'
                  : 'Em pontos corridos não é possível incluir jogadores depois do início.'}
              </p>
              {suico && qtdeRodadas > comCheckin - 2 && (
                <p className="font-medium text-destructive">
                  Atenção: {qtdeRodadas} rodadas exigem ao menos {qtdeRodadas + 2} jogadores.
                </p>
              )}
            </>
          }
          rotuloConfirmar="Iniciar"
          acao={() => iniciarTorneioAcao(torneioId)}
          sucesso="Torneio iniciado. Boa partida!"
          aoSucesso={() => router.replace(`/admin/torneios/${torneioId}?aba=rodada`)}
          className="px-4"
        />
        <Confirmar
          rotulo="Excluir torneio"
          rotuloPendente="Excluindo…"
          titulo={`Excluir "${nome}"?`}
          descricao={
            <p>O torneio e todas as inscrições serão apagados. Não é possível desfazer.</p>
          }
          rotuloConfirmar="Excluir"
          acao={() => excluirTorneioAcao(torneioId)}
          sucesso="Torneio excluído."
          aoSucesso={() => router.push('/torneios')}
          destrutivo
          variante="outline"
          className="border-destructive/40 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
        />
      </div>
    </div>
  );
}
