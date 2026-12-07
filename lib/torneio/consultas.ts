import { prisma } from '@/lib/db';
import { MotorTorneio } from './motor';
import type { EstadoMotor } from './tipos';

export interface TorneioResumo {
  id: string;
  nome: string;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  ritmo: string;
  dataInicio: Date;
  status: 'CRIADO' | 'EM_ANDAMENTO' | 'FINALIZADO';
  rodadaAtual: number;
  totalRodadas: number | null;
  qtdeInscritos: number;
}

export interface Desempates {
  medianBuchholz: number;
  buchholz: number;
  sonnebornBerger: number;
}

export interface JogadorPublico {
  torneioJogadorId: string;
  nome: string;
  rating: number;
  pontos: number;
  posicao: number;
  ativo: boolean;
  desempates: Desempates | null;
}

export interface PartidaPublica {
  id: string;
  brancas: { nome: string };
  negras: { nome: string } | null;
  resultado: string | null;
  wo: boolean;
}

export interface TorneioPublico extends TorneioResumo {
  descricao: string | null;
  /** Vazio só em torneios criados antes de o campo existir. */
  local: string;
  inscricao: string | null;
  /** Markdown. */
  regulamento: string | null;
  inscricoesAbertas: boolean;
  /** `null` = sem limite. */
  limiteVagas: number | null;
  classificacao: JogadorPublico[];
  rodadas: { numero: number; dataInicio: Date; partidas: PartidaPublica[] }[];
}

export interface JogadorAdmin extends JogadorPublico {
  jogadorId: string;
  ratingInscricao: number;
}

export interface TorneioAdmin extends Omit<TorneioPublico, 'classificacao'> {
  classificacao: JogadorAdmin[];
}

// Apenas campos do torneio; nunca dados privados de jogador.
const SELECT_RESUMO = {
  id: true,
  nome: true,
  tipo: true,
  ritmo: true,
  dataInicio: true,
  status: true,
  rodadaAtual: true,
  qtdeRodadas: true,
  estadoPareamento: true,
  _count: { select: { inscritos: true } },
} as const;

interface LinhaResumo {
  id: string;
  nome: string;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  ritmo: string;
  dataInicio: Date;
  status: 'CRIADO' | 'EM_ANDAMENTO' | 'FINALIZADO';
  rodadaAtual: number;
  qtdeRodadas: number;
  estadoPareamento: unknown;
  _count: { inscritos: number };
}

function paraResumo(t: LinhaResumo): TorneioResumo {
  let totalRodadas: number | null;
  if (t.estadoPareamento) {
    totalRodadas = MotorTorneio.carregar(t.estadoPareamento as EstadoMotor).totalRodadas();
  } else {
    totalRodadas = t.tipo === 'SUICO' ? t.qtdeRodadas : null;
  }
  return {
    id: t.id,
    nome: t.nome,
    tipo: t.tipo,
    ritmo: t.ritmo,
    dataInicio: t.dataInicio,
    status: t.status,
    rodadaAtual: t.rodadaAtual,
    totalRodadas,
    qtdeInscritos: t._count.inscritos,
  };
}

const PESO_STATUS = { EM_ANDAMENTO: 0, CRIADO: 1, FINALIZADO: 2 } as const;

/** Em andamento; depois criados por data crescente; depois finalizados por data decrescente. */
function ordenar<T extends { status: keyof typeof PESO_STATUS; dataInicio: Date }>(
  lista: T[],
): T[] {
  return [...lista].sort((a, b) => {
    if (a.status !== b.status) return PESO_STATUS[a.status] - PESO_STATUS[b.status];
    const d = a.dataInicio.getTime() - b.dataInicio.getTime();
    return a.status === 'FINALIZADO' ? -d : d;
  });
}

export async function listarTorneios(f: {
  busca?: string;
  incluirFinalizados?: boolean;
}): Promise<TorneioResumo[]> {
  const busca = f.busca?.trim();
  const linhas = await prisma.torneio.findMany({
    // a collation utf8mb4_unicode_ci das tabelas (definida na migration) ignora acento e caixa
    where: {
      ...(busca ? { nome: { contains: busca } } : {}),
      ...(f.incluirFinalizados ? {} : { status: { not: 'FINALIZADO' } }),
    },
    select: SELECT_RESUMO,
  });
  return ordenar(linhas.map(paraResumo));
}

export async function minhaInscricao(torneioId: string, jogadorId: string): Promise<boolean> {
  const n = await prisma.torneioJogador.count({ where: { torneioId, jogadorId } });
  return n > 0;
}

export async function meusTorneios(jogadorId: string): Promise<TorneioResumo[]> {
  const linhas = await prisma.torneio.findMany({
    where: { inscritos: { some: { jogadorId } } },
    select: SELECT_RESUMO,
  });
  return ordenar(linhas.map(paraResumo));
}

async function carregarTorneio(id: string) {
  return prisma.torneio.findUnique({
    where: { id },
    select: {
      ...SELECT_RESUMO,
      descricao: true,
      local: true,
      inscricao: true,
      regulamento: true,
      inscricoesAbertas: true,
      limiteVagas: true,
      inscritos: {
        select: {
          id: true,
          jogadorId: true,
          ratingInscricao: true,
          ativo: true,
          pontos: true,
          ordem: true,
          desempates: true,
          jogador: { select: { nome: true } },
        },
      },
      rodadas: {
        orderBy: { numero: 'asc' },
        select: {
          numero: true,
          dataInicio: true,
          partidas: {
            orderBy: { id: 'asc' },
            select: {
              id: true,
              resultado: true,
              wo: true,
              brancas: { select: { jogador: { select: { nome: true } } } },
              negras: { select: { jogador: { select: { nome: true } } } },
            },
          },
        },
      },
    },
  });
}

function montar(t: NonNullable<Awaited<ReturnType<typeof carregarTorneio>>>): TorneioAdmin {
  const iniciado = t.status !== 'CRIADO';
  const inscritos = [...t.inscritos].sort((a, b) =>
    iniciado
      ? a.ordem - b.ordem
      : b.ratingInscricao - a.ratingInscricao || a.jogador.nome.localeCompare(b.jogador.nome),
  );
  return {
    ...paraResumo(t),
    descricao: t.descricao,
    local: t.local,
    inscricao: t.inscricao,
    regulamento: t.regulamento,
    inscricoesAbertas: t.inscricoesAbertas,
    limiteVagas: t.limiteVagas,
    classificacao: inscritos.map((i, idx) => ({
      torneioJogadorId: i.id,
      jogadorId: i.jogadorId,
      ratingInscricao: i.ratingInscricao,
      nome: i.jogador.nome,
      rating: i.ratingInscricao,
      pontos: i.pontos,
      posicao: idx + 1,
      ativo: i.ativo,
      desempates: iniciado ? (i.desempates as Desempates | null) : null,
    })),
    rodadas: t.rodadas.map((r) => ({
      numero: r.numero,
      dataInicio: r.dataInicio,
      partidas: r.partidas.map((p) => ({
        id: p.id,
        brancas: { nome: p.brancas.jogador.nome },
        negras: p.negras ? { nome: p.negras.jogador.nome } : null,
        resultado: p.resultado,
        wo: p.wo,
      })),
    })),
  };
}

export async function obterTorneioAdmin(id: string): Promise<TorneioAdmin | null> {
  const t = await carregarTorneio(id);
  return t ? montar(t) : null;
}

export async function obterTorneioPublico(id: string): Promise<TorneioPublico | null> {
  const t = await obterTorneioAdmin(id);
  if (!t) return null;
  return {
    ...t,
    classificacao: t.classificacao.map((j) => ({
      torneioJogadorId: j.torneioJogadorId,
      nome: j.nome,
      rating: j.rating,
      pontos: j.pontos,
      posicao: j.posicao,
      ativo: j.ativo,
      desempates: j.desempates,
    })),
  };
}

export interface LadoPartidaAdmin {
  torneioJogadorId: string;
  nome: string;
  ativo: boolean;
}

export interface PartidaAdmin {
  id: string;
  brancas: LadoPartidaAdmin;
  negras: LadoPartidaAdmin | null;
  resultado: string | null;
  wo: boolean;
}

/** Partidas de uma rodada para a tela do admin (com ids das inscrições e quem foi retirado). */
export async function partidasRodadaAdmin(
  torneioId: string,
  numero: number,
): Promise<PartidaAdmin[]> {
  const lado = {
    select: { id: true, ativo: true, jogador: { select: { nome: true } } },
  } as const;
  const partidas = await prisma.partida.findMany({
    where: { rodada: { torneioId, numero } },
    orderBy: { id: 'asc' },
    select: { id: true, resultado: true, wo: true, brancas: lado, negras: lado },
  });
  const paraLado = (l: { id: string; ativo: boolean; jogador: { nome: string } }) => ({
    torneioJogadorId: l.id,
    nome: l.jogador.nome,
    ativo: l.ativo,
  });
  return partidas.map((p) => ({
    id: p.id,
    brancas: paraLado(p.brancas),
    negras: p.negras ? paraLado(p.negras) : null,
    resultado: p.resultado,
    wo: p.wo,
  }));
}
