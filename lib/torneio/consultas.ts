import { prisma } from '@/lib/db';
import { MotorTorneio } from './motor';
import { cumpreRegra, descreverRegra } from './regra-categoria';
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
  /** Vazio só em torneios criados antes de o campo existir. */
  local: string;
  /** `null` = sem limite. */
  limiteVagas: number | null;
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
  /** Presença confirmada no check-in. */
  checkin: boolean;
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
  inscricao: string | null;
  /** Markdown. */
  regulamento: string | null;
  inscricoesAbertas: boolean;
  checkinLiberado: boolean;
  /** Jogadores veem a classificação durante o torneio (finalizado, sempre veem). */
  classificacaoPublica: boolean;
  /** Sem os ausentes (inscritos sem check-in no início), que vêm em `ausentes`. */
  classificacao: JogadorPublico[];
  ausentes: JogadorPublico[];
  rodadas: { numero: number; dataInicio: Date; partidas: PartidaPublica[] }[];
  categorias: CategoriaPublica[];
}

/** Categoria de classificação; `membros` são `torneioJogadorId` (sem idade nem sexo). */
export interface CategoriaPublica {
  id: string;
  nome: string;
  /** Ex.: "Até 12 anos · Feminino". */
  regra: string;
  membros: string[];
}

export interface CategoriaAdmin extends CategoriaPublica {
  idadeMin: number | null;
  idadeMax: number | null;
  sexo: 'M' | 'F' | null;
  /** Inscritos que cumprem a regra (antes dos ajustes manuais). */
  automaticos: string[];
}

export interface JogadorAdmin extends JogadorPublico {
  jogadorId: string;
  ratingInscricao: number;
}

export interface TorneioAdmin extends Omit<
  TorneioPublico,
  'classificacao' | 'ausentes' | 'categorias'
> {
  classificacao: JogadorAdmin[];
  ausentes: JogadorAdmin[];
  categorias: CategoriaAdmin[];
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
  local: true,
  limiteVagas: true,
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
  local: string;
  limiteVagas: number | null;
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
    local: t.local,
    limiteVagas: t.limiteVagas,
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

/** Inscrição do jogador no torneio (`null` se não inscrito). */
export async function minhaInscricao(
  torneioId: string,
  jogadorId: string,
): Promise<{ checkin: boolean } | null> {
  const i = await prisma.torneioJogador.findUnique({
    where: { torneioId_jogadorId: { torneioId, jogadorId } },
    select: { checkinEm: true },
  });
  return i ? { checkin: i.checkinEm !== null } : null;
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
      inscricao: true,
      regulamento: true,
      inscricoesAbertas: true,
      checkinLiberado: true,
      classificacaoPublica: true,
      inscritos: {
        select: {
          checkinEm: true,
          ausente: true,
          id: true,
          jogadorId: true,
          ratingInscricao: true,
          ativo: true,
          pontos: true,
          ordem: true,
          desempates: true,
          // sexo e nascimento só para calcular as categorias; nunca saem no DTO
          jogador: { select: { nome: true, sexo: true, dataNascimento: true } },
        },
      },
      categorias: {
        orderBy: [{ criadaEm: 'asc' }, { nome: 'asc' }],
        select: {
          id: true,
          nome: true,
          idadeMin: true,
          idadeMax: true,
          sexo: true,
          ajustes: { select: { torneioJogadorId: true, incluir: true } },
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
  const ordenados = [...t.inscritos].sort((a, b) =>
    iniciado
      ? a.ordem - b.ordem
      : b.ratingInscricao - a.ratingInscricao || a.jogador.nome.localeCompare(b.jogador.nome),
  );
  const jogadorAdmin = (i: (typeof ordenados)[number], idx: number): JogadorAdmin => ({
    torneioJogadorId: i.id,
    jogadorId: i.jogadorId,
    ratingInscricao: i.ratingInscricao,
    nome: i.jogador.nome,
    rating: i.ratingInscricao,
    pontos: i.pontos,
    posicao: idx + 1,
    ativo: i.ativo,
    desempates: iniciado ? (i.desempates as Desempates | null) : null,
    checkin: i.checkinEm !== null,
  });
  return {
    ...paraResumo(t),
    descricao: t.descricao,
    inscricao: t.inscricao,
    regulamento: t.regulamento,
    inscricoesAbertas: t.inscricoesAbertas,
    checkinLiberado: t.checkinLiberado,
    classificacaoPublica: t.classificacaoPublica,
    classificacao: ordenados.filter((i) => !i.ausente).map(jogadorAdmin),
    ausentes: ordenados
      .filter((i) => i.ausente)
      .sort((a, b) => a.jogador.nome.localeCompare(b.jogador.nome, 'pt-BR'))
      .map((i) => ({ ...jogadorAdmin(i, 0), posicao: 0 })),
    categorias: t.categorias.map((c) => {
      const automaticos = t.inscritos
        .filter((i) => cumpreRegra(c, i.jogador, t.dataInicio))
        .map((i) => i.id);
      const incluir = c.ajustes.filter((a) => a.incluir).map((a) => a.torneioJogadorId);
      const tirar = new Set(c.ajustes.filter((a) => !a.incluir).map((a) => a.torneioJogadorId));
      const membros = new Set([...automaticos, ...incluir].filter((id) => !tirar.has(id)));
      return {
        id: c.id,
        nome: c.nome,
        regra: descreverRegra(c),
        idadeMin: c.idadeMin,
        idadeMax: c.idadeMax,
        sexo: c.sexo,
        automaticos,
        membros: t.inscritos.filter((i) => membros.has(i.id)).map((i) => i.id),
      };
    }),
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
  // Lista explícita de campos: nada de `jogadorId` nem dados privados no DTO público.
  const publico = (j: JogadorAdmin): JogadorPublico => ({
    torneioJogadorId: j.torneioJogadorId,
    nome: j.nome,
    rating: j.rating,
    pontos: j.pontos,
    posicao: j.posicao,
    ativo: j.ativo,
    desempates: j.desempates,
    checkin: j.checkin,
  });
  return {
    ...t,
    classificacao: t.classificacao.map(publico),
    ausentes: t.ausentes.map(publico),
    categorias: t.categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      regra: c.regra,
      membros: c.membros,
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

/** Classificação da categoria: a ordem da geral, com as posições recontadas de 1 em diante. */
export function classificacaoDaCategoria(
  geral: JogadorPublico[],
  categoria: Pick<CategoriaPublica, 'membros'>,
): JogadorPublico[] {
  const membros = new Set(categoria.membros);
  return geral
    .filter((j) => membros.has(j.torneioJogadorId))
    .map((j, i) => ({ ...j, posicao: i + 1 }));
}
