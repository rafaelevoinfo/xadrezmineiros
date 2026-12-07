'use client';

import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';
import {
  ajustarRatingAcao,
  criarEInscreverAcao,
  inscreverAdminAcao,
  marcarCheckinAdminAcao,
  removerInscritoAcao,
  retirarJogadorAcao,
} from '@/app/actions/torneio';
import { aoEnviar, Campo, CAMPO_INPUT, CamposJogador } from '@/components/campos-jogador';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { JogadorAdmin } from '@/lib/torneio/consultas';
import { cn } from '@/lib/utils';
import { Confirmar } from './confirmar';
import { PainelCheckin } from './painel-checkin';
import { SeletorJogador } from './seletor-jogador';
import { useAcao } from './usar-acao';

type Props = {
  torneioId: string;
  status: 'CRIADO' | 'EM_ANDAMENTO' | 'FINALIZADO';
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  inscritos: JogadorAdmin[];
  /** Inscritos sem check-in no início (fora do emparceiramento). */
  ausentes: JogadorAdmin[];
  checkinLiberado: boolean;
  /** Na última rodada do suíço não há rodada para um atrasado jogar. */
  naUltimaRodada: boolean;
};

/** Aba "Jogadores": inscrever/remover antes do início; incluir atrasado e retirar depois. */
export function InscritosAdmin({
  torneioId,
  status,
  tipo,
  inscritos,
  ausentes,
  checkinLiberado,
  naUltimaRodada,
}: Props) {
  const naoIniciado = status === 'CRIADO';
  const podeIncluirAtrasado = status === 'EM_ANDAMENTO' && tipo === 'SUICO' && !naUltimaRodada;
  const podeIncluir = naoIniciado || podeIncluirAtrasado;
  const ativos = inscritos.filter((j) => j.ativo).length;
  const mostrarCheckin = naoIniciado && checkinLiberado;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="titulo-inscritos" className="min-w-0 space-y-3">
        {naoIniciado && (
          <PainelCheckin
            torneioId={torneioId}
            checkinLiberado={checkinLiberado}
            inscritos={inscritos.length}
            comCheckin={inscritos.filter((j) => j.checkin).length}
          />
        )}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-inscritos" className="font-titulo text-xl text-texto">
            Inscritos
          </h2>
          <p className="text-sm text-secundario">
            {inscritos.length === 1 ? '1 jogador' : `${inscritos.length} jogadores`}
            {!naoIniciado && ativos !== inscritos.length && ` · ${ativos} ativos`}
          </p>
        </div>
        {inscritos.length === 0 ? (
          <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
            Nenhum jogador inscrito ainda.
          </p>
        ) : (
          <ul className="divide-y divide-borda rounded-md border border-borda bg-superficie">
            {inscritos.map((j) => (
              <LinhaInscrito
                key={j.torneioJogadorId}
                torneioId={torneioId}
                jogador={j}
                naoIniciado={naoIniciado}
                emAndamento={status === 'EM_ANDAMENTO'}
                mostrarCheckin={mostrarCheckin}
              />
            ))}
          </ul>
        )}
        {ausentes.length > 0 && (
          <section aria-labelledby="titulo-ausentes" className="space-y-2 pt-2">
            <h3 id="titulo-ausentes" className="text-sm font-medium text-secundario">
              Ausentes — sem check-in no início ({ausentes.length})
            </h3>
            <ul className="divide-y divide-borda rounded-md border border-borda bg-superficie">
              {ausentes.map((j) => (
                <LinhaAusente
                  key={j.torneioJogadorId}
                  torneioId={torneioId}
                  jogador={j}
                  podeIncluir={podeIncluirAtrasado}
                />
              ))}
            </ul>
          </section>
        )}
      </section>

      {podeIncluir && (
        <IncluirJogador
          torneioId={torneioId}
          atrasado={!naoIniciado}
          inscritos={inscritos.map((j) => j.jogadorId)}
        />
      )}
    </div>
  );
}

function LinhaAusente({
  torneioId,
  jogador: j,
  podeIncluir,
}: {
  torneioId: string;
  jogador: JogadorAdmin;
  podeIncluir: boolean;
}) {
  const { pendente, executar } = useAcao();
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 basis-40 break-words text-secundario">{j.nome}</span>
      {podeIncluir && (
        <Button
          variant="outline"
          size="sm"
          disabled={pendente}
          onClick={() =>
            executar(() => inscreverAdminAcao(torneioId, j.jogadorId), {
              sucesso: `${j.nome} incluído como atrasado.`,
            })
          }
        >
          {pendente ? 'Incluindo…' : 'Chegou: incluir como atrasado'}
        </Button>
      )}
    </li>
  );
}

function LinhaInscrito({
  torneioId,
  jogador: j,
  naoIniciado,
  emAndamento,
  mostrarCheckin,
}: {
  torneioId: string;
  jogador: JogadorAdmin;
  naoIniciado: boolean;
  emAndamento: boolean;
  mostrarCheckin: boolean;
}) {
  const { pendente, executar } = useAcao();
  const [rating, setRating] = useState(String(j.ratingInscricao));
  const alterado = rating.trim() !== String(j.ratingInscricao);
  const idRating = `rating-${j.torneioJogadorId}`;

  function salvarRating() {
    const n = Number(rating);
    executar(() => ajustarRatingAcao(j.torneioJogadorId, n), {
      sucesso: `Rating de ${j.nome} atualizado.`,
      aoErro: () => {
        setRating(String(j.ratingInscricao));
      },
    });
  }

  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-sm',
        !j.ativo && 'opacity-60',
      )}
    >
      <span className="min-w-0 flex-1 basis-40 font-medium break-words text-texto">
        {j.nome}
        {!j.ativo && (
          <span className="ml-2 rounded-sm border border-borda px-1.5 py-0.5 text-xs font-normal text-secundario">
            retirado
          </span>
        )}
      </span>
      {mostrarCheckin && (
        <label className="flex items-center gap-1.5 text-xs font-medium text-texto">
          <Checkbox
            checked={j.checkin}
            disabled={pendente}
            onCheckedChange={(v) =>
              executar(() => marcarCheckinAdminAcao(torneioId, j.torneioJogadorId, v === true), {
                sucesso:
                  v === true ? `${j.nome}: presença confirmada.` : `${j.nome}: check-in desfeito.`,
              })
            }
            aria-label={`Presença de ${j.nome}`}
          />
          Presente
        </label>
      )}
      {naoIniciado ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (alterado) salvarRating();
            }}
            className="flex items-center gap-1.5"
          >
            <label htmlFor={idRating} className="text-xs text-secundario">
              Rating
            </label>
            <Input
              id={idRating}
              type="number"
              inputMode="numeric"
              min={0}
              max={4000}
              step={1}
              required
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              disabled={pendente}
              className="h-8 w-20 bg-white/70 tabular-nums"
            />
            {alterado && (
              <Button type="submit" size="sm" disabled={pendente}>
                Salvar
              </Button>
            )}
          </form>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            disabled={pendente}
            onClick={() =>
              executar(() => removerInscritoAcao(torneioId, j.jogadorId), {
                sucesso: `${j.nome} removido do torneio.`,
              })
            }
          >
            {pendente ? 'Removendo…' : 'Remover'}
          </Button>
        </>
      ) : (
        <>
          <span className="text-xs text-secundario tabular-nums">Rating {j.ratingInscricao}</span>
          {emAndamento && j.ativo && (
            <Confirmar
              rotulo="Retirar"
              rotuloPendente="Retirando…"
              titulo={`Retirar ${j.nome}?`}
              descricao={
                <>
                  <p>
                    A retirada é <strong>definitiva</strong>: o jogador não entra nas próximas
                    rodadas e não pode voltar ao torneio.
                  </p>
                  <p>
                    Se ele tiver partida sem resultado na rodada atual, o adversário vence por W.O.
                  </p>
                </>
              }
              rotuloConfirmar="Retirar jogador"
              acao={() => retirarJogadorAcao(torneioId, j.torneioJogadorId)}
              sucesso={`${j.nome} foi retirado do torneio.`}
              destrutivo
              variante="ghost"
              tamanho="sm"
              className="text-destructive hover:text-destructive"
            />
          )}
        </>
      )}
    </li>
  );
}

function IncluirJogador({
  torneioId,
  atrasado,
  inscritos,
}: {
  torneioId: string;
  atrasado: boolean;
  inscritos: string[];
}) {
  const { pendente, executar } = useAcao();
  const [criando, setCriando] = useState(false);
  const titulo = atrasado ? 'Incluir jogador atrasado' : 'Inscrever jogadores';

  return (
    <section
      aria-labelledby="titulo-incluir"
      className="h-fit space-y-4 rounded-md border border-borda bg-superficie p-4"
    >
      <div>
        <h2 id="titulo-incluir" className="font-titulo text-lg text-texto">
          {titulo}
        </h2>
        {atrasado && (
          <p className="mt-1 text-xs text-secundario">
            Entra a partir da próxima rodada, com derrota nas rodadas já geradas.
          </p>
        )}
      </div>
      <SeletorJogador
        inscritos={inscritos}
        pendente={pendente}
        rotuloBotao={atrasado ? 'Incluir' : 'Inscrever'}
        aoEscolher={(j) =>
          executar(() => inscreverAdminAcao(torneioId, j.id), {
            sucesso: atrasado ? `${j.nome} incluído no torneio.` : `${j.nome} inscrito.`,
          })
        }
      />
      <Dialog open={criando} onOpenChange={(v) => !pendente && setCriando(v)}>
        <DialogTrigger asChild>
          <Button variant="outline" className="w-full">
            <UserPlusIcon aria-hidden />
            Criar jogador sem conta
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-titulo text-lg">Criar jogador sem conta</DialogTitle>
            <DialogDescription>
              {atrasado
                ? 'O jogador é cadastrado e incluído como atrasado neste torneio.'
                : 'O jogador é cadastrado e inscrito neste torneio. Se depois criar uma conta, o organizador pode vincular o histórico.'}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={aoEnviar((form) =>
              executar(() => criarEInscreverAcao(torneioId, form), {
                sucesso: atrasado ? 'Jogador criado e incluído.' : 'Jogador criado e inscrito.',
                aoSucesso: () => setCriando(false),
                // O jogador já foi cadastrado: reenviar o formulário criaria outro.
                aoErro: (r) => {
                  if (r.codigo === 'JOGADOR_CRIADO_SEM_INSCRICAO') setCriando(false);
                },
              }),
            )}
            className="grid gap-4"
          >
            <CamposJogador>
              <Campo id="email" rotulo="E-mail (opcional)">
                <Input
                  id="email"
                  name="email"
                  type="email"
                  maxLength={191}
                  autoComplete="off"
                  className={CAMPO_INPUT}
                />
              </Campo>
            </CamposJogador>
            <Button type="submit" size="lg" className="h-10" disabled={pendente}>
              {pendente ? 'Salvando…' : atrasado ? 'Criar e incluir' : 'Criar e inscrever'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
