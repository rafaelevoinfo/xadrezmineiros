import type { Metadata } from 'next';
import { Check, MapPin, Settings } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { SeloStatus, TIPO, textoRodada } from '@/components/cartao-torneio';
import { ListaRodadas } from '@/components/lista-rodadas';
import { Markdown } from '@/components/markdown';
import { ClassificacaoComCategorias } from '@/components/classificacao-categorias';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatarDataHora } from '@/lib/datas';
import { obterSessao } from '@/lib/sessao';
import { minhaInscricao, obterTorneioPublico, type JogadorPublico } from '@/lib/torneio/consultas';
import { cn } from '@/lib/utils';
import { Inscricao } from './inscricao';

const carregar = cache((id: string) => obterTorneioPublico(id));

export async function generateMetadata({ params }: PageProps<'/torneios/[id]'>): Promise<Metadata> {
  const t = await carregar((await params).id);
  return { title: t?.nome ?? 'Torneio não encontrado' };
}

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
      {children}
    </p>
  );
}

const ABA =
  'h-auto px-3 py-1.5 data-active:bg-superficie data-active:text-texto data-active:shadow-sm';

export default async function PaginaTorneio({ params }: PageProps<'/torneios/[id]'>) {
  const { id } = await params;
  const t = await carregar(id);
  if (!t) notFound();

  const sessao = await obterSessao();
  const minha = sessao?.jogador ? await minhaInscricao(t.id, sessao.jogador.id) : null;
  const naoIniciado = t.status === 'CRIADO';
  const esgotado = t.limiteVagas !== null && t.qtdeInscritos >= t.limiteVagas;
  const inscritos = [...t.classificacao].sort(
    (a, b) => b.rating - a.rating || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
  const mostrarCheckin = naoIniciado && t.checkinLiberado;
  const comCheckin = t.classificacao.filter((j) => j.checkin).length;
  const admin = sessao?.usuario.papel === 'ADMIN';
  // Por padrão, suspense até o fim: o público só vê a classificação do torneio finalizado,
  // a menos que o admin a deixe visível; o admin vê sempre.
  const finalizado = t.status === 'FINALIZADO';
  const mostrarClassificacao = finalizado || t.classificacaoPublica || admin;
  const abaInicial = naoIniciado ? 'inscritos' : mostrarClassificacao ? 'classificacao' : 'rodadas';

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-10">
      <header className="border-b border-borda pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <SeloStatus status={t.status} />
          {t.rodadaAtual > 0 && (
            <Badge variant="outline" className="rounded-full border-destaque text-destaque">
              {textoRodada(t)}
            </Badge>
          )}
          {admin && (
            <Link
              href={`/admin/torneios/${t.id}`}
              aria-label="Gerenciar torneio"
              title="Gerenciar torneio"
              className="ml-auto rounded-md p-2 text-secundario transition-colors hover:bg-borda/50 hover:text-destaque"
            >
              <Settings className="size-5" aria-hidden />
            </Link>
          )}
        </div>
        <h1 className="mt-3 font-titulo text-3xl leading-tight break-words text-texto sm:text-4xl">
          {t.nome}
        </h1>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:flex sm:flex-wrap">
          <Dado rotulo="Tipo">{TIPO[t.tipo]}</Dado>
          <Dado rotulo="Ritmo">{t.ritmo}</Dado>
          <Dado rotulo="Início">
            <time dateTime={t.dataInicio.toISOString()}>{formatarDataHora(t.dataInicio)}</time>
          </Dado>
          <Dado rotulo={t.limiteVagas === null ? 'Inscritos' : 'Vagas'}>
            {t.limiteVagas === null ? (
              t.qtdeInscritos
            ) : (
              <>
                {t.qtdeInscritos} de {t.limiteVagas}
                {esgotado && naoIniciado && (
                  <span className="ml-2 text-xs font-semibold text-destructive uppercase">
                    esgotadas
                  </span>
                )}
              </>
            )}
          </Dado>
          {t.local && (
            <Dado rotulo="Local" className="col-span-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.local)}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir no mapa"
                className="inline-flex items-start gap-1 break-words hover:text-destaque hover:underline"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-destaque" aria-hidden />
                {t.local}
              </a>
            </Dado>
          )}
        </dl>
        {t.descricao && (
          <p className="mt-4 max-w-3xl whitespace-pre-line text-secundario">{t.descricao}</p>
        )}
        <div id="inscricao" className="mt-5 scroll-mt-20 empty:hidden">
          <Inscricao
            torneioId={t.id}
            logado={sessao !== null}
            inscrito={minha !== null}
            meuCheckin={minha?.checkin ?? false}
            checkinLiberado={t.checkinLiberado}
            inscricoesAbertas={naoIniciado && t.inscricoesAbertas}
            naoIniciado={naoIniciado}
            vagasEsgotadas={esgotado}
            infoInscricao={t.inscricao}
            regulamento={t.regulamento ? <Markdown texto={t.regulamento} /> : null}
          />
        </div>
      </header>

      <Tabs defaultValue={abaInicial} className="mt-6 gap-4">
        <TabsList className="h-auto w-full justify-start overflow-x-auto overflow-y-hidden bg-borda/50 sm:w-fit">
          {mostrarClassificacao && (
            <TabsTrigger value="classificacao" className={ABA}>
              Classificação
            </TabsTrigger>
          )}
          <TabsTrigger value="rodadas" className={ABA}>
            Rodadas
          </TabsTrigger>
          <TabsTrigger value="inscritos" className={ABA}>
            Inscritos ({t.qtdeInscritos})
          </TabsTrigger>
        </TabsList>

        {mostrarClassificacao && (
          <TabsContent value="classificacao" className="space-y-3">
            {!finalizado && !t.classificacaoPublica && (
              <p className="text-sm text-secundario">
                Só administradores veem a classificação antes do fim do torneio.
              </p>
            )}
            {naoIniciado ? (
              <Vazio>A classificação aparece quando o torneio começar.</Vazio>
            ) : (
              <ClassificacaoComCategorias
                geral={t.classificacao}
                categorias={t.categorias}
                tipo={t.tipo}
                finalizado={finalizado}
              />
            )}
          </TabsContent>
        )}

        <TabsContent value="rodadas">
          {t.rodadas.length === 0 ? (
            <Vazio>Nenhuma rodada ainda.</Vazio>
          ) : (
            <ListaRodadas rodadas={t.rodadas} />
          )}
        </TabsContent>

        <TabsContent value="inscritos" className="space-y-3">
          {mostrarCheckin && (
            <p className="text-sm text-secundario">
              Check-in: {comCheckin} de {inscritos.length} confirmados pela organização.
            </p>
          )}
          {inscritos.length === 0 ? (
            <Vazio>Nenhum jogador inscrito ainda.</Vazio>
          ) : (
            <ListaInscritos jogadores={inscritos} mostrarCheckin={mostrarCheckin} />
          )}
          {t.ausentes.length > 0 && (
            <section aria-labelledby="titulo-ausentes" className="space-y-2 pt-2">
              <h2 id="titulo-ausentes" className="text-sm font-medium text-secundario">
                Não compareceram ({t.ausentes.length})
              </h2>
              <ListaInscritos jogadores={t.ausentes} ausentes />
            </section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ListaInscritos({
  jogadores,
  mostrarCheckin = false,
  ausentes = false,
}: {
  jogadores: JogadorPublico[];
  mostrarCheckin?: boolean;
  ausentes?: boolean;
}) {
  return (
    <ol className="divide-y divide-borda rounded-md border border-borda bg-superficie">
      {jogadores.map((j) => (
        <li
          key={j.torneioJogadorId}
          className={cn(
            'flex items-center justify-between gap-3 px-3 py-2 text-sm',
            (ausentes || !j.ativo) && 'opacity-60',
          )}
        >
          <span className="min-w-0 break-words text-texto">
            {j.nome}
            {!ausentes && !j.ativo && (
              <span className="ml-2 text-xs text-secundario">retirado</span>
            )}
            {ausentes && <span className="ml-2 text-xs text-secundario">não compareceu</span>}
            {mostrarCheckin && j.checkin && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-sucesso">
                <Check className="size-3.5" aria-hidden />
                presente
              </span>
            )}
          </span>
          <span className="shrink-0 text-secundario tabular-nums">
            <span className="sr-only">Rating </span>
            {j.rating}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Dado({
  rotulo,
  className,
  children,
}: {
  rotulo: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <dt className="text-xs tracking-wide text-secundario uppercase">{rotulo}</dt>
      <dd className="font-medium text-texto">{children}</dd>
    </div>
  );
}
