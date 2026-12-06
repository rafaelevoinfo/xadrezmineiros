'use client';

import { useRouter } from 'next/navigation';
import { excluirTorneioAcao, iniciarTorneioAcao } from '@/app/actions/torneio';
import { Confirmar } from './confirmar';

type Props = {
  torneioId: string;
  nome: string;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  qtdeRodadas: number;
  inscritos: number;
};

/** "Iniciar torneio" e "Excluir" (só para torneio ainda não iniciado). */
export function AcoesTorneio({ torneioId, nome, tipo, qtdeRodadas, inscritos }: Props) {
  const router = useRouter();
  const suico = tipo === 'SUICO';

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <Confirmar
        rotulo="Iniciar torneio"
        rotuloPendente="Iniciando…"
        titulo="Iniciar o torneio?"
        descricao={
          <>
            <p>
              A rodada 1 será emparceirada com{' '}
              {inscritos === 1 ? 'o único inscrito' : `os ${inscritos} inscritos`} e as inscrições
              serão fechadas.
            </p>
            <p>
              Depois disso não dá para mudar tipo, {suico ? 'rodadas' : 'turnos'}, ritmo, data nem
              os ratings de inscrição.{' '}
              {suico
                ? 'Novos jogadores só entram como atrasados.'
                : 'Em pontos corridos não é possível incluir jogadores depois do início.'}
            </p>
            {suico && qtdeRodadas > inscritos - 2 && (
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
        descricao={<p>O torneio e todas as inscrições serão apagados. Não é possível desfazer.</p>}
        rotuloConfirmar="Excluir"
        acao={() => excluirTorneioAcao(torneioId)}
        sucesso="Torneio excluído."
        aoSucesso={() => router.push('/torneios')}
        destrutivo
        variante="outline"
        className="border-destructive/40 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
      />
    </div>
  );
}
