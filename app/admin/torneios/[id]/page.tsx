import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { AbasTorneio, type Aba } from '@/components/admin/abas-torneio';
import { AcoesTorneio } from '@/components/admin/acoes-torneio';
import { CategoriasAdmin } from '@/components/admin/categorias-admin';
import { FormTorneio } from '@/components/admin/form-torneio';
import { InscritosAdmin } from '@/components/admin/inscritos-admin';
import { PainelRodadaAtual } from '@/components/admin/partida-resultado';
import { SeloStatus, TIPO, textoRodada } from '@/components/cartao-torneio';
import { ListaRodadas } from '@/components/lista-rodadas';
import { ClassificacaoComCategorias } from '@/components/classificacao-categorias';
import { Badge } from '@/components/ui/badge';
import { formatarDataHora, paraDataHoraLocal } from '@/lib/datas';
import { prisma } from '@/lib/db';
import { exigirAdminPagina } from '@/lib/sessao';
import { obterTorneioAdmin, partidasRodadaAdmin } from '@/lib/torneio/consultas';

export const metadata: Metadata = { title: 'Gerenciar torneio' };

function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
      {children}
    </p>
  );
}

export default async function GerenciarTorneio({ params }: PageProps<'/admin/torneios/[id]'>) {
  const { id } = await params;
  await exigirAdminPagina(`/admin/torneios/${id}`);
  const t = await obterTorneioAdmin(id);
  if (!t) notFound();
  const config = await prisma.torneio.findUniqueOrThrow({
    where: { id },
    select: { qtdeRodadas: true },
  });
  const partidas = t.rodadaAtual > 0 ? await partidasRodadaAdmin(id, t.rodadaAtual) : [];

  const naoIniciado = t.status === 'CRIADO';
  const emAndamento = t.status === 'EM_ANDAMENTO';
  const anteriores = t.rodadas.filter((r) => !emAndamento || r.numero < t.rodadaAtual);
  const inscritosPorNome = naoIniciado
    ? t.classificacao
    : [...t.classificacao].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const abas: Aba[] = [
    {
      valor: 'rodada',
      rotulo: 'Rodada atual',
      conteudo: emAndamento ? (
        <PainelRodadaAtual
          torneioId={t.id}
          rodada={t.rodadaAtual}
          totalRodadas={t.totalRodadas}
          partidas={partidas}
        />
      ) : (
        <Vazio>
          {naoIniciado
            ? 'O torneio ainda não começou. Inscreva os jogadores e inicie em Configurações.'
            : 'O torneio foi finalizado. Veja a classificação final.'}
        </Vazio>
      ),
    },
    {
      valor: 'classificacao',
      rotulo: 'Classificação',
      conteudo: naoIniciado ? (
        <Vazio>A classificação aparece quando o torneio começar.</Vazio>
      ) : (
        <ClassificacaoComCategorias
          geral={t.classificacao}
          categorias={t.categorias}
          tipo={t.tipo}
          finalizado={t.status === 'FINALIZADO'}
        />
      ),
    },
    {
      valor: 'jogadores',
      rotulo: `Jogadores (${t.qtdeInscritos})`,
      conteudo: (
        <InscritosAdmin
          torneioId={t.id}
          status={t.status}
          tipo={t.tipo}
          inscritos={inscritosPorNome}
          ausentes={t.ausentes}
          checkinLiberado={t.checkinLiberado}
          naUltimaRodada={emAndamento && t.totalRodadas !== null && t.rodadaAtual >= t.totalRodadas}
        />
      ),
    },
    {
      valor: 'categorias',
      rotulo: `Categorias (${t.categorias.length})`,
      conteudo: (
        <CategoriasAdmin
          torneioId={t.id}
          categorias={t.categorias}
          inscritos={inscritosPorNome.map((j) => ({
            torneioJogadorId: j.torneioJogadorId,
            nome: j.nome,
          }))}
        />
      ),
    },
    {
      valor: 'anteriores',
      rotulo: 'Rodadas anteriores',
      conteudo:
        anteriores.length === 0 ? (
          <Vazio>Nenhuma rodada encerrada ainda.</Vazio>
        ) : (
          <ListaRodadas rodadas={anteriores} />
        ),
    },
    {
      valor: 'configuracoes',
      rotulo: 'Configurações',
      conteudo: (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section
            aria-labelledby="titulo-editar"
            className="rounded-md border border-borda bg-superficie p-4 sm:p-6"
          >
            <h2 id="titulo-editar" className="mb-4 font-titulo text-xl text-texto">
              Dados do torneio
            </h2>
            <FormTorneio
              valores={{
                id: t.id,
                nome: t.nome,
                descricao: t.descricao,
                local: t.local,
                inscricao: t.inscricao,
                regulamento: t.regulamento,
                tipo: t.tipo,
                qtdeRodadas: config.qtdeRodadas,
                ritmo: t.ritmo,
                dataInicio: paraDataHoraLocal(t.dataInicio),
                inscricoesAbertas: t.inscricoesAbertas,
                classificacaoPublica: t.classificacaoPublica,
                limiteVagas: t.limiteVagas,
                iniciado: !naoIniciado,
              }}
            />
          </section>
          {naoIniciado && (
            <section
              aria-labelledby="titulo-acoes"
              className="h-fit space-y-3 rounded-md border border-borda bg-superficie p-4"
            >
              <h2 id="titulo-acoes" className="font-titulo text-lg text-texto">
                Andamento
              </h2>
              <p className="text-sm text-secundario">
                No dia do evento, libere o check-in; com os presentes confirmados, inicie o torneio
                para gerar a rodada 1.
              </p>
              <AcoesTorneio
                torneioId={t.id}
                nome={t.nome}
                tipo={t.tipo}
                qtdeRodadas={config.qtdeRodadas}
                inscritos={t.qtdeInscritos}
                checkinLiberado={t.checkinLiberado}
                comCheckin={t.classificacao.filter((j) => j.checkin).length}
              />
            </section>
          )}
        </div>
      ),
    },
  ];

  const padrao = emAndamento ? 'rodada' : naoIniciado ? 'jogadores' : 'classificacao';

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:pt-10">
      <header className="border-b border-borda pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium tracking-wide text-destaque uppercase">Admin</span>
          <SeloStatus status={t.status} />
          {t.rodadaAtual > 0 && (
            <Badge variant="outline" className="rounded-full border-destaque text-destaque">
              {textoRodada(t)}
            </Badge>
          )}
        </div>
        <h1 className="mt-3 font-titulo text-3xl leading-tight break-words text-texto sm:text-4xl">
          {t.nome}
        </h1>
        <p className="mt-2 text-sm text-secundario">
          {TIPO[t.tipo]} · {t.ritmo} ·{' '}
          {t.qtdeInscritos === 1 ? '1 jogador' : `${t.qtdeInscritos} jogadores`}
          {t.limiteVagas !== null && ` de ${t.limiteVagas} vagas`} ·{' '}
          <time dateTime={t.dataInicio.toISOString()}>{formatarDataHora(t.dataInicio)}</time>
          {naoIniciado && ` · inscrições ${t.inscricoesAbertas ? 'abertas' : 'fechadas'}`}
        </p>
        <Link
          href={`/torneios/${t.id}`}
          className="mt-3 inline-block text-sm font-medium text-destaque hover:underline"
        >
          Ver página pública →
        </Link>
      </header>

      <Suspense>
        <AbasTorneio abas={abas} padrao={padrao} />
      </Suspense>
    </div>
  );
}
