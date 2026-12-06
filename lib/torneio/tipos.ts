export type TipoTorneio = 'SUICO' | 'PONTOS_CORRIDOS';

export type ResultadoPartida = '1-0' | '0-1' | '1/2-1/2';

export interface ConfigMotor {
  nome: string;
  tipo: TipoTorneio;
  qtdeRodadas: number;
}

/** `id` é o `TorneioJogador.id` do banco. */
export interface JogadorMotor {
  id: string;
  nome: string;
  rating: number;
}

export interface PartidaMotor {
  idPartidaMotor: string;
  rodada: number;
  brancasId: string;
  negrasId: string | null;
  resultado: ResultadoPartida | 'bye' | null;
}

export interface LinhaClassificacao {
  jogadorId: string;
  posicao: number;
  pontos: number;
  ativo: boolean;
  desempates: { medianBuchholz: number; buchholz: number; sonnebornBerger: number };
}

/** `LoadableTournamentValues` da tournament-organizer, serializado. */
export type EstadoMotor = Record<string, unknown>;
