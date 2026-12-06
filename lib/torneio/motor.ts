import Manager from 'tournament-organizer';
import type { Match, Tournament } from 'tournament-organizer/components';
import type { LoadableTournamentValues } from 'tournament-organizer/interfaces';
import { ErroDominio } from '@/lib/erros';
import type {
  ConfigMotor,
  EstadoMotor,
  JogadorMotor,
  LinhaClassificacao,
  PartidaMotor,
  ResultadoPartida,
} from './tipos';

const PONTUACAO = { win: 1, draw: 0.5, loss: 0, bye: 1 };

/** Placar `(vitórias do jogador 1, vitórias do jogador 2, empates)` para `enterResult`. */
const PLACAR: Record<ResultadoPartida, [number, number, number]> = {
  '1-0': [1, 0, 0],
  '0-1': [0, 1, 0],
  '1/2-1/2': [0, 0, 1],
};

/** Retirados ficam no `meta` do torneio: `endTournament()` desativa todos os jogadores. */
interface MetaMotor {
  retirados?: string[];
}

/**
 * Encapsula a `tournament-organizer` 4.1.1. Não tem estado próprio além do torneio da
 * biblioteca: `exportar()`/`carregar()` fazem a ida e volta completa.
 */
export class MotorTorneio {
  private constructor(private torneio: Tournament) {}

  static criar(config: ConfigMotor, jogadores: JogadorMotor[]): MotorTorneio {
    const suico = config.tipo === 'SUICO';
    const torneio = new Manager().createTournament(config.nome, {
      sorting: 'descending',
      seating: true,
      scoring: {
        ...PONTUACAO,
        tiebreaks: suico
          ? ['median buchholz', 'solkoff', 'sonneborn berger']
          : ['sonneborn berger', 'versus'],
      },
      stageOne: suico
        ? { format: 'swiss', rounds: config.qtdeRodadas }
        : { format: config.qtdeRodadas === 2 ? 'double-round-robin' : 'round-robin' },
    });
    for (const j of jogadores) torneio.createPlayer(j.nome, j.id).set({ value: j.rating });
    return new MotorTorneio(torneio);
  }

  static carregar(estado: EstadoMotor): MotorTorneio {
    return new MotorTorneio(reconstruir(estado));
  }

  iniciar(): PartidaMotor[] {
    this.torneio.startTournament();
    if (this.ehSuico()) this.semearRodada1();
    return this.partidasDaRodada(1);
  }

  rodadaAtual(): number {
    return this.torneio.getRoundNumber();
  }

  /** No suíço é a `qtdeRodadas`; em pontos corridos a biblioteca só calcula ao iniciar. */
  totalRodadas(): number {
    return this.torneio.getStageOne().rounds;
  }

  partidasDaRodada(n: number): PartidaMotor[] {
    return this.torneio
      .getMatchesByRound(n)
      .filter((m) => !m.isLoss() && (m.getPlayer1().id !== null || m.getPlayer2().id !== null))
      .map(paraPartida);
  }

  lancarResultado(idPartidaMotor: string, r: ResultadoPartida): void {
    this.torneio.enterResult(idPartidaMotor, ...PLACAR[r]);
  }

  limparResultado(idPartidaMotor: string): void {
    // `clearResult` reativa os dois jogadores; preserva quem estava retirado.
    const partida = this.torneio.getMatch(idPartidaMotor);
    const jogadores = [partida.getPlayer1().id, partida.getPlayer2().id]
      .filter((id): id is string => id !== null)
      .map((id) => this.torneio.getPlayer(id));
    const ativos = jogadores.map((j) => j.isActive());
    this.torneio.clearResult(idPartidaMotor);
    jogadores.forEach((j, i) => j.set({ active: ativos[i] }));
  }

  rodadaCompleta(): boolean {
    return this.torneio.getMatchesByRound(this.rodadaAtual()).every((m) => !m.isActive());
  }

  ehUltimaRodada(): boolean {
    return this.totalRodadas() > 0 && this.rodadaAtual() === this.totalRodadas();
  }

  proximaRodada(): PartidaMotor[] {
    if (!this.rodadaCompleta()) {
      throw new ErroDominio('RODADA_INCOMPLETA', 'Há partidas sem resultado na rodada atual.');
    }
    const antes = this.exportar();
    const precisaBye = this.ehSuico() && this.torneio.getActivePlayers().length % 2 === 1;
    for (const jogadorBye of precisaBye ? this.candidatosAoBye() : [null]) {
      try {
        this.avancar(jogadorBye);
        return this.partidasDaRodada(this.rodadaAtual());
      } catch {
        this.torneio = reconstruir(antes);
      }
    }
    throw new ErroDominio(
      'SEM_EMPARCEIRAMENTO',
      `Não foi possível emparceirar a rodada ${this.rodadaAtual() + 1}.`,
    );
  }

  finalizar(): void {
    this.torneio.endTournament();
  }

  incluirAtrasado(j: JogadorMotor): void {
    if (!this.ehSuico()) {
      throw new ErroDominio(
        'ATRASADO_SO_SUICO',
        'Só é possível incluir jogador atrasado em torneio suíço.',
      );
    }
    this.torneio.createPlayer(j.nome, j.id).set({ value: j.rating });
    for (let r = 1; r <= this.rodadaAtual(); r++) this.torneio.assignLoss(j.id, r);
  }

  retirar(jogadorId: string): void {
    this.torneio.removePlayer(jogadorId);
    this.torneio.set({ meta: { retirados: [...this.retirados(), jogadorId] } });
  }

  classificacao(): LinhaClassificacao[] {
    const retirados = new Set(this.retirados());
    return this.torneio.getStandings().map((s, i) => ({
      jogadorId: s.player.getId(),
      posicao: i + 1,
      pontos: s.matchPoints,
      ativo: !retirados.has(s.player.getId()),
      desempates: {
        medianBuchholz: s.tiebreaks.medianBuchholz,
        buchholz: s.tiebreaks.solkoff,
        sonnebornBerger: s.tiebreaks.sonnebornBerger,
      },
    }));
  }

  exportar(): EstadoMotor {
    return JSON.parse(JSON.stringify(this.torneio.getValues())) as EstadoMotor;
  }

  private ehSuico(): boolean {
    return this.torneio.getStageOne().format === 'swiss';
  }

  private retirados(): string[] {
    return (this.torneio.getValues().meta as MetaMotor).retirados ?? [];
  }

  /**
   * A biblioteca embaralha os jogadores e prefere ratings próximos na rodada 1. Pela regra
   * do suíço (sistema holandês), a metade de cima enfrenta a de baixo (1×n/2+1, 2×n/2+2…),
   * com cores alternadas por mesa, e o bye fica com o de menor rating. Só reatribui os
   * jogadores das partidas que a própria biblioteca criou.
   */
  private semearRodada1(): void {
    const partidas = this.torneio.getMatchesByRound(1);
    for (const m of partidas) {
      for (const id of [m.getPlayer1().id, m.getPlayer2().id]) {
        if (id !== null) this.torneio.getPlayer(id).removeMatch(m.getId());
      }
    }
    const ordem = this.torneio.getActivePlayers().sort((a, b) => b.getValue() - a.getValue());
    const jogadorBye = ordem.length % 2 === 1 ? ordem.pop() : undefined;
    const metade = ordem.length / 2;
    partidas
      .filter((m) => !m.isBye())
      .forEach((m, i) => {
        const [alto, baixo] = [ordem[i], ordem[i + metade]];
        const [brancas, negras] = i % 2 === 0 ? [alto, baixo] : [baixo, alto];
        m.set({ player1: { id: brancas.getId() }, player2: { id: negras.getId() } });
        brancas.addMatch({ id: m.getId(), opponent: negras.getId(), seating: 1 });
        negras.addMatch({ id: m.getId(), opponent: brancas.getId(), seating: -1 });
      });
    const partidaBye = partidas.find((m) => m.isBye());
    if (jogadorBye && partidaBye) {
      partidaBye.set({ player1: { id: jogadorBye.getId() } });
      jogadorBye.addMatch({ id: partidaBye.getId(), opponent: null, bye: true, win: 1 });
    }
  }

  /**
   * Avança a rodada. No suíço com número ímpar, o bye é escolhido aqui: a biblioteca às
   * vezes repete o bye para o mesmo jogador. O escolhido fica fora do emparceiramento e
   * recebe `assignBye`. Lança se a biblioteca falhar ou deixar alguém sem adversário
   * (quando não há emparceiramento sem repetir adversário, ela dá bye a vários jogadores).
   */
  private avancar(jogadorBye: string | null): void {
    const bye = jogadorBye === null ? null : this.torneio.getPlayer(jogadorBye);
    bye?.set({ active: false });
    this.torneio.nextRound();
    if (!this.ehSuico()) return;
    const semAdversario = this.partidasDaRodada(this.rodadaAtual()).filter(
      (p) => p.resultado === 'bye',
    );
    if (semAdversario.length > 0) throw new Error('emparceiramento incompleto');
    if (bye) {
      bye.set({ active: true });
      this.torneio.assignBye(bye.getId(), this.rodadaAtual());
    }
  }

  /**
   * Ativos do último colocado para o primeiro: antes os que ainda não tiveram bye. Quem já
   * teve só entra quando o histórico não deixa outra saída (rodadas demais para o grupo).
   */
  private candidatosAoBye(): string[] {
    const jaTiveram = new Set(
      this.torneio
        .getMatches()
        .filter((m) => m.isBye())
        .map((m) => m.getPlayer1().id),
    );
    const ativos = this.torneio
      .getStandings()
      .map((s) => s.player.getId())
      .filter((id) => this.torneio.getPlayer(id).isActive())
      .reverse();
    return [
      ...ativos.filter((id) => !jaTiveram.has(id)),
      ...ativos.filter((id) => jaTiveram.has(id)),
    ];
  }
}

function reconstruir(estado: EstadoMotor): Tournament {
  const valores = estado as unknown as LoadableTournamentValues;
  const torneio = new Manager().loadTournament(valores);
  // `loadTournament` não restaura a marca `loss` das derrotas atribuídas (atrasados).
  for (const m of valores.matches) if (m.loss) torneio.getMatch(m.id).set({ loss: true });
  return torneio;
}

function paraPartida(m: Match): PartidaMotor {
  const p1 = m.getPlayer1();
  const p2 = m.getPlayer2();
  const base = { idPartidaMotor: m.getId(), rodada: m.getRoundNumber() };
  if (m.isBye() || p1.id === null || p2.id === null) {
    return { ...base, brancasId: (p1.id ?? p2.id) as string, negrasId: null, resultado: 'bye' };
  }
  return { ...base, brancasId: p1.id, negrasId: p2.id, resultado: resultadoDe(m) };
}

function resultadoDe(m: Match): ResultadoPartida | null {
  if (m.isActive()) return null;
  const p1 = m.getPlayer1();
  if (p1.win > p1.loss) return '1-0';
  if (p1.loss > p1.win) return '0-1';
  if (p1.draw > 0) return '1/2-1/2';
  return null;
}
