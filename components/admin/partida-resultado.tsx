'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import {
  finalizarTorneioAcao,
  gerarProximaRodadaAcao,
  lancarResultadoAcao,
} from '@/app/actions/torneio';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { PartidaAdmin } from '@/lib/torneio/consultas';
import type { ResultadoPartida } from '@/lib/torneio/tipos';
import { cn } from '@/lib/utils';
import { Confirmar } from './confirmar';
import { useAcao } from './usar-acao';

const BOTOES: { resultado: ResultadoPartida; rotulo: string; descricao: string }[] = [
  { resultado: '1-0', rotulo: '1-0', descricao: 'vitória das brancas' },
  { resultado: '1/2-1/2', rotulo: '½', descricao: 'empate' },
  { resultado: '0-1', rotulo: '0-1', descricao: 'vitória das negras' },
];

const BOTAO =
  'h-8 min-w-10 rounded-md border border-[#c9b48e] bg-white px-2 text-xs font-semibold tabular-nums text-texto hover:bg-fundo';
const MARCADO = 'border-cabecalho bg-cabecalho text-white hover:bg-cabecalho/90';

/** Uma partida da rodada atual com os botões de resultado (clicar em outro corrige). */
export function PartidaResultado({ partida: p, mesa }: { partida: PartidaAdmin; mesa: number }) {
  const { pendente, executar } = useAcao();
  const [escolhendoWo, setEscolhendoWo] = useState(false);
  const bye = p.negras === null || p.resultado === 'bye';
  const retirado = !p.brancas.ativo || (p.negras !== null && !p.negras.ativo);
  const bloqueado = pendente || retirado;

  function lancar(resultado: ResultadoPartida, wo: boolean) {
    setEscolhendoWo(false);
    executar(() => lancarResultadoAcao(p.id, resultado, wo));
  }

  return (
    <li
      className={cn(
        'grid grid-cols-[1.5rem_1fr] gap-x-2 gap-y-2 rounded-md border border-borda bg-superficie px-3 py-2 text-sm',
        'sm:grid-cols-[1.75rem_1fr_auto_1fr] sm:items-center',
        pendente && 'opacity-70',
      )}
      aria-busy={pendente}
    >
      <span className="row-span-3 pt-0.5 text-right text-xs text-secundario tabular-nums sm:row-span-1 sm:pt-0">
        <span className="sr-only">Mesa </span>
        {mesa}
      </span>
      <span className="min-w-0 font-medium break-words text-texto">
        <span className="sr-only">Brancas: </span>
        {p.brancas.nome}
        {!p.brancas.ativo && <Retirado />}
      </span>
      <div className="order-last col-start-2 flex flex-wrap gap-1 sm:order-none sm:col-start-auto sm:justify-center">
        {bye ? (
          <span className="rounded-md bg-destaque px-2 py-1 text-xs font-semibold text-white">
            folga
          </span>
        ) : (
          <>
            {BOTOES.map((b) => {
              const marcado = !p.wo && p.resultado === b.resultado;
              return (
                <button
                  key={b.resultado}
                  type="button"
                  disabled={bloqueado}
                  aria-pressed={marcado}
                  aria-label={`${b.rotulo} (${b.descricao})`}
                  onClick={() => lancar(b.resultado, false)}
                  className={cn(BOTAO, marcado && MARCADO, 'disabled:opacity-60')}
                >
                  {b.rotulo}
                </button>
              );
            })}
            <button
              type="button"
              disabled={bloqueado}
              aria-pressed={p.wo}
              aria-label={
                p.wo ? `W.O. (${p.resultado === '1-0' ? 'brancas' : 'negras'} vencem)` : 'W.O.'
              }
              onClick={() => setEscolhendoWo(true)}
              className={cn(BOTAO, p.wo && MARCADO, 'disabled:opacity-60')}
            >
              {p.wo ? `W.O. ${p.resultado === '1-0' ? '1-0' : '0-1'}` : 'W.O.'}
            </button>
          </>
        )}
      </div>
      <span className="min-w-0 break-words text-texto sm:text-right">
        {p.negras ? (
          <>
            <span className="sr-only">Negras: </span>
            <span className="font-medium">{p.negras.nome}</span>
            {!p.negras.ativo && <Retirado />}
          </>
        ) : (
          <span className="text-secundario">—</span>
        )}
      </span>

      {p.negras && (
        <Dialog open={escolhendoWo} onOpenChange={setEscolhendoWo}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-titulo text-lg">Vitória por W.O.</DialogTitle>
              <DialogDescription>
                Quem venceu? O adversário não compareceu ou abandonou sem jogar.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Button variant="outline" size="lg" onClick={() => lancar('1-0', true)}>
                Brancas: {p.brancas.nome}
              </Button>
              <Button variant="outline" size="lg" onClick={() => lancar('0-1', true)}>
                Negras: {p.negras.nome}
              </Button>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancelar</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </li>
  );
}

function Retirado() {
  return (
    <span className="ml-2 rounded-sm border border-borda px-1.5 py-0.5 text-xs font-normal text-secundario">
      retirado
    </span>
  );
}

type PainelProps = {
  torneioId: string;
  rodada: number;
  totalRodadas: number | null;
  partidas: PartidaAdmin[];
};

/** Aba "Rodada atual": partidas, contagem de resultados e o botão de avançar ou finalizar. */
export function PainelRodadaAtual({ torneioId, rodada, totalRodadas, partidas }: PainelProps) {
  const router = useRouter();
  const { pendente, executar } = useAcao();
  const [semEmparceiramento, setSemEmparceiramento] = useState(false);
  const jogos = partidas.filter((p) => p.negras !== null && p.resultado !== 'bye');
  const comResultado = jogos.filter((p) => p.resultado !== null).length;
  const completa = comResultado === jogos.length;
  const ultima = totalRodadas !== null && rodada >= totalRodadas;
  const podeFinalizar = ultima || semEmparceiramento;

  function gerar() {
    executar(() => gerarProximaRodadaAcao(torneioId, rodada), {
      sucesso: `Rodada ${rodada + 1} gerada.`,
      aoErro: (r) => {
        if (r.codigo === 'SEM_EMPARCEIRAMENTO') {
          setSemEmparceiramento(true);
          toast.warning(r.erro);
          return true;
        }
        if (r.codigo === 'RODADA_JA_GERADA') {
          toast.info(r.erro);
          router.refresh();
          return true;
        }
      },
    });
  }

  return (
    <section aria-labelledby="titulo-rodada-atual" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="titulo-rodada-atual" className="font-titulo text-xl text-texto">
          Rodada {rodada}
          {totalRodadas ? <span className="text-secundario"> de {totalRodadas}</span> : null}
        </h2>
        <p className="text-sm text-secundario" aria-live="polite">
          {comResultado} de {jogos.length} com resultado
        </p>
      </div>

      <ol className="space-y-2">
        {partidas.map((p, i) => (
          <PartidaResultado key={p.id} partida={p} mesa={i + 1} />
        ))}
      </ol>

      {semEmparceiramento && !ultima && (
        <p
          role="alert"
          className="rounded-md border border-destaque/40 bg-destaque/10 px-3 py-2 text-sm text-texto"
        >
          Não há emparceiramento possível para a rodada {rodada + 1} sem repetir confrontos. O
          torneio pode ser finalizado agora com a classificação atual.
        </p>
      )}

      <div className="flex flex-col gap-2 border-t border-borda pt-3 sm:flex-row sm:items-center">
        {podeFinalizar ? (
          <Confirmar
            rotulo="Finalizar torneio"
            rotuloPendente="Finalizando…"
            titulo="Finalizar o torneio?"
            descricao={
              <p>
                A classificação atual vira a final e não será possível lançar ou corrigir resultados
                depois.
              </p>
            }
            rotuloConfirmar="Finalizar"
            acao={() => finalizarTorneioAcao(torneioId)}
            sucesso="Torneio finalizado."
            aoSucesso={() => router.replace(`/admin/torneios/${torneioId}?aba=classificacao`)}
            desabilitado={!completa}
            className="px-4"
          />
        ) : (
          <Button size="lg" className="px-4" disabled={!completa || pendente} onClick={gerar}>
            {pendente ? 'Gerando…' : `Gerar rodada ${rodada + 1}`}
          </Button>
        )}
        {!completa && (
          <span className="text-xs text-secundario">
            Libera quando todas as partidas tiverem resultado.
          </span>
        )}
      </div>
    </section>
  );
}
