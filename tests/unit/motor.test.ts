import { describe, expect, it } from 'vitest';
import { ErroDominio } from '@/lib/erros';
import { MotorTorneio } from '@/lib/torneio/motor';
import type {
  JogadorMotor,
  LinhaClassificacao,
  PartidaMotor,
  ResultadoPartida,
} from '@/lib/torneio/tipos';

function jogadores(n: number): JogadorMotor[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `j${i + 1}`,
    nome: `Jogador ${i + 1}`,
    rating: 2000 - i * 50,
  }));
}

const RESULTADOS: ResultadoPartida[] = ['1-0', '0-1', '1/2-1/2'];

function jogarRodada(m: MotorTorneio, r = m.rodadaAtual()) {
  m.partidasDaRodada(r)
    .filter((p) => p.resultado !== 'bye')
    .forEach((p, i) => m.lancarResultado(p.idPartidaMotor, RESULTADOS[i % RESULTADOS.length]));
}

function chavePar(a: string, b: string) {
  return [a, b].sort().join('-');
}

function jogos(partidas: PartidaMotor[]) {
  return partidas.filter((p) => p.negrasId !== null);
}

function linha(c: LinhaClassificacao[], id: string) {
  const l = c.find((x) => x.jogadorId === id);
  if (!l) throw new Error(`jogador ${id} fora da classificação`);
  return l;
}

function capturarErro(fn: () => unknown): ErroDominio {
  try {
    fn();
  } catch (e) {
    if (e instanceof ErroDominio) return e;
    throw e;
  }
  throw new Error('nenhum erro lançado');
}

describe('MotorTorneio', () => {
  it('suíço completo de 6 rodadas, 7 jogadores, com vitória, derrota, empate e bye', () => {
    const m = MotorTorneio.criar({ nome: 'Aberto', tipo: 'SUICO', qtdeRodadas: 6 }, jogadores(7));
    const r1 = m.iniciar();
    expect(r1).toHaveLength(4);
    const byes = r1.filter((p) => p.negrasId === null);
    expect(byes).toHaveLength(1);
    expect(byes[0].resultado).toBe('bye');
    expect(m.totalRodadas()).toBe(6);

    const vistos = new Set<string>();
    for (let r = 1; r <= 6; r++) {
      const partidas = m.partidasDaRodada(r);
      expect(partidas).toHaveLength(4);
      expect(partidas.filter((p) => p.resultado === 'bye')).toHaveLength(1);
      for (const p of jogos(partidas)) {
        const par = chavePar(p.brancasId, p.negrasId!);
        expect(vistos.has(par), `${par} repetido na rodada ${r}`).toBe(false);
        vistos.add(par);
      }
      jogarRodada(m);
      if (r < 6) {
        expect(m.ehUltimaRodada()).toBe(false);
        m.proximaRodada();
      }
    }
    expect(m.rodadaAtual()).toBe(6);
    expect(m.ehUltimaRodada()).toBe(true);

    m.finalizar();
    const c = m.classificacao();
    expect(c).toHaveLength(7);
    expect(c.map((l) => l.posicao)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(c.reduce((s, l) => s + l.pontos, 0)).toBe(6 * 3 + 6 * 0.5);
    const chave = (l: LinhaClassificacao) => [
      l.pontos,
      l.desempates.medianBuchholz,
      l.desempates.buchholz,
      l.desempates.sonnebornBerger,
    ];
    for (let i = 1; i < c.length; i++) {
      const [a, b] = [chave(c[i - 1]), chave(c[i])];
      const k = a.findIndex((v, j) => v !== b[j]);
      if (k !== -1) expect(a[k]).toBeGreaterThan(b[k]);
    }
  });

  it('rodada 1 do suíço emparelha a metade de cima contra a de baixo pelo rating', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 5 }, jogadores(8));
    const pares = m.iniciar().map((p) => chavePar(p.brancasId, p.negrasId!));
    expect(pares).toContain(chavePar('j1', 'j5'));
    expect(pares.sort()).toEqual(
      [
        chavePar('j1', 'j5'),
        chavePar('j2', 'j6'),
        chavePar('j3', 'j7'),
        chavePar('j4', 'j8'),
      ].sort(),
    );
  });

  it('suíço não repete bye; na rodada 1 o bye fica com o menor rating', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 5 }, jogadores(9));
    const comBye: string[] = [];
    for (let r = 1; r <= 5; r++) {
      const partidas = r === 1 ? m.iniciar() : m.proximaRodada();
      const byes = partidas.filter((p) => p.resultado === 'bye');
      expect(byes).toHaveLength(1);
      comBye.push(byes[0].brancasId);
      jogarRodada(m);
    }
    expect(comBye[0]).toBe('j9');
    expect(new Set(comBye).size).toBe(5);
  });

  it('round-robin: 4 jogadores → 3 rodadas, todos se enfrentam uma vez', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(4),
    );
    m.iniciar();
    expect(m.totalRodadas()).toBe(3);
    const contagem = new Map<string, number>();
    for (let r = 1; r <= 3; r++) {
      for (const p of jogos(m.partidasDaRodada(r))) {
        const par = chavePar(p.brancasId, p.negrasId!);
        contagem.set(par, (contagem.get(par) ?? 0) + 1);
      }
      jogarRodada(m);
      if (r < 3) m.proximaRodada();
    }
    expect(m.ehUltimaRodada()).toBe(true);
    expect(contagem.size).toBe(6);
    expect([...contagem.values()].every((n) => n === 1)).toBe(true);
  });

  it('double-round-robin: 4 jogadores → 6 rodadas, cores invertidas no 2º turno', () => {
    const m = MotorTorneio.criar(
      { nome: 'DRR', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 2 },
      jogadores(4),
    );
    m.iniciar();
    expect(m.totalRodadas()).toBe(6);
    const vezes = new Map<string, PartidaMotor[]>();
    for (let r = 1; r <= 6; r++) {
      for (const p of jogos(m.partidasDaRodada(r))) {
        const par = chavePar(p.brancasId, p.negrasId!);
        vezes.set(par, [...(vezes.get(par) ?? []), p]);
      }
      jogarRodada(m);
      if (r < 6) m.proximaRodada();
    }
    expect(vezes.size).toBe(6);
    for (const [primeira, segunda] of vezes.values()) {
      expect(segunda).toBeDefined();
      expect(primeira.rodada).toBeLessThanOrEqual(3);
      expect(segunda.rodada).toBeGreaterThan(3);
      expect(segunda.negrasId).toBe(primeira.brancasId);
      expect(segunda.brancasId).toBe(primeira.negrasId);
    }
    expect([...vezes.values()].every((ps) => ps.length === 2)).toBe(true);
  });

  it('round-robin com 5 jogadores tem um bye por rodada', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR5', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(5),
    );
    m.iniciar();
    expect(m.totalRodadas()).toBe(5);
    const comBye = new Set<string>();
    for (let r = 1; r <= 5; r++) {
      const byes = m.partidasDaRodada(r).filter((p) => p.resultado === 'bye');
      expect(byes).toHaveLength(1);
      expect(byes[0].negrasId).toBeNull();
      comBye.add(byes[0].brancasId);
      jogarRodada(m);
      if (r < 5) m.proximaRodada();
    }
    expect(comBye.size).toBe(5);
  });

  it('limparResultado permite corrigir', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 3 }, jogadores(4));
    const [p] = m.iniciar();
    m.lancarResultado(p.idPartidaMotor, '1-0');
    m.limparResultado(p.idPartidaMotor);
    expect(
      m.partidasDaRodada(1).find((x) => x.idPartidaMotor === p.idPartidaMotor)?.resultado,
    ).toBeNull();
    m.lancarResultado(p.idPartidaMotor, '0-1');
    expect(
      m.partidasDaRodada(1).find((x) => x.idPartidaMotor === p.idPartidaMotor)?.resultado,
    ).toBe('0-1');
    const c = m.classificacao();
    expect(linha(c, p.brancasId).pontos).toBe(0);
    expect(linha(c, p.negrasId!).pontos).toBe(1);
  });

  it('rodadaCompleta', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 3 }, jogadores(4));
    const [a, b] = m.iniciar();
    expect(m.rodadaCompleta()).toBe(false);
    m.lancarResultado(a.idPartidaMotor, '1/2-1/2');
    expect(m.rodadaCompleta()).toBe(false);
    m.lancarResultado(b.idPartidaMotor, '1-0');
    expect(m.rodadaCompleta()).toBe(true);
  });

  it('incluirAtrasado no suíço', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 5 }, jogadores(5));
    m.iniciar();
    jogarRodada(m);
    m.proximaRodada();
    jogarRodada(m);
    m.incluirAtrasado({ id: 'j6', nome: 'Atrasado', rating: 1500 });
    expect(m.partidasDaRodada(2).some((p) => p.brancasId === 'j6' || p.negrasId === 'j6')).toBe(
      false,
    );
    expect(linha(m.classificacao(), 'j6').pontos).toBe(0);
    const r3 = m.proximaRodada();
    expect(r3).toHaveLength(3);
    expect(r3.filter((p) => p.brancasId === 'j6' || p.negrasId === 'j6')).toHaveLength(1);
  });

  it('incluirAtrasado em pontos corridos lança ATRASADO_SO_SUICO', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(4),
    );
    m.iniciar();
    const erro = capturarErro(() => m.incluirAtrasado({ id: 'j9', nome: 'X', rating: 1500 }));
    expect(erro.codigo).toBe('ATRASADO_SO_SUICO');
  });

  it('retirar no suíço', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 4 }, jogadores(6));
    m.iniciar();
    jogarRodada(m);
    m.retirar('j1');
    const r2 = m.proximaRodada();
    expect(r2.some((p) => p.brancasId === 'j1' || p.negrasId === 'j1')).toBe(false);
    expect(r2.filter((p) => p.resultado === 'bye')).toHaveLength(1);
    expect(linha(m.classificacao(), 'j1').ativo).toBe(false);
    expect(linha(m.classificacao(), 'j2').ativo).toBe(true);
    jogarRodada(m);
    m.finalizar();
    expect(linha(m.classificacao(), 'j1').ativo).toBe(false);
    expect(linha(m.classificacao(), 'j2').ativo).toBe(true);
  });

  it('retirar em pontos corridos', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(4),
    );
    m.iniciar();
    const adversariosFuturos = [2, 3].map((r) => {
      const p = m.partidasDaRodada(r).find((x) => x.brancasId === 'j1' || x.negrasId === 'j1')!;
      return p.brancasId === 'j1' ? p.negrasId! : p.brancasId;
    });
    jogarRodada(m);
    m.retirar('j1');
    for (const [i, r] of [2, 3].entries()) {
      const partidas = m.partidasDaRodada(r);
      expect(partidas.some((p) => p.brancasId === 'j1' || p.negrasId === 'j1')).toBe(false);
      const bye = partidas.find((p) => p.brancasId === adversariosFuturos[i]);
      expect(bye).toMatchObject({ negrasId: null, resultado: 'bye' });
    }
    const pontosAntes = linha(m.classificacao(), adversariosFuturos[0]).pontos;
    m.proximaRodada();
    expect(linha(m.classificacao(), adversariosFuturos[0]).pontos).toBe(pontosAntes + 0.5);
    expect(linha(m.classificacao(), 'j1').ativo).toBe(false);
  });

  it('exportar/carregar preserva o estado', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 5 }, jogadores(6));
    m.iniciar();
    jogarRodada(m);
    m.proximaRodada();
    jogarRodada(m);
    const m2 = MotorTorneio.carregar(JSON.parse(JSON.stringify(m.exportar())));
    expect(m2.classificacao()).toEqual(m.classificacao());
    expect(m2.rodadaAtual()).toBe(2);
    expect(m2.totalRodadas()).toBe(5);
    expect(m2.partidasDaRodada(2)).toEqual(m.partidasDaRodada(2));
    const r3 = m2.proximaRodada();
    expect(r3).toHaveLength(3);
    expect(m2.rodadaAtual()).toBe(3);
  });

  it('exportar/carregar preserva a derrota atribuída ao atrasado', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 5 }, jogadores(5));
    m.iniciar();
    jogarRodada(m);
    m.incluirAtrasado({ id: 'j6', nome: 'Atrasado', rating: 1500 });
    const m2 = MotorTorneio.carregar(JSON.parse(JSON.stringify(m.exportar())));
    expect(m2.partidasDaRodada(1)).toEqual(m.partidasDaRodada(1));
    expect(m2.partidasDaRodada(1).some((p) => p.brancasId === 'j6')).toBe(false);
  });

  it('suíço sem emparceiramento possível lança SEM_EMPARCEIRAMENTO', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 6 }, jogadores(3));
    m.iniciar();
    const erro = capturarErro(() => {
      for (let r = 1; r < 6; r++) {
        jogarRodada(m);
        m.proximaRodada();
      }
    });
    expect(erro.codigo).toBe('SEM_EMPARCEIRAMENTO');
    const rodada = m.rodadaAtual();
    expect(m.rodadaCompleta()).toBe(true);
    expect(m.partidasDaRodada(rodada + 1)).toEqual([]);
  });

  function jogarAteOFim(m: MotorTorneio) {
    jogarRodada(m);
    while (!m.ehUltimaRodada()) {
      m.proximaRodada();
      jogarRodada(m);
    }
  }

  function participa(p: PartidaMotor, id: string) {
    return p.brancasId === id || p.negrasId === id;
  }

  it('round-robin ímpar: retirado antes da rodada do seu bye não trava o torneio', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR5', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(5),
    );
    m.iniciar();
    const retirado = m.partidasDaRodada(3).find((p) => p.resultado === 'bye')!.brancasId;
    jogarRodada(m);
    m.retirar(retirado);
    m.proximaRodada();
    jogarAteOFim(m);
    expect(m.rodadaAtual()).toBe(5);
    for (let r = 2; r <= 5; r++) {
      expect(m.partidasDaRodada(r).some((p) => participa(p, retirado))).toBe(false);
    }
  });

  it('round-robin: dois retirados com partida futura entre si não travam o torneio', () => {
    const m = MotorTorneio.criar(
      { nome: 'RR', tipo: 'PONTOS_CORRIDOS', qtdeRodadas: 1 },
      jogadores(4),
    );
    m.iniciar();
    const mutua = jogos(m.partidasDaRodada(3))[0];
    const [a, b] = [mutua.brancasId, mutua.negrasId!];
    jogarRodada(m);
    m.retirar(a);
    m.retirar(b);
    m.proximaRodada();
    jogarRodada(m);
    const pontos = (id: string) => linha(m.classificacao(), id).pontos;
    const [pa, pb] = [pontos(a), pontos(b)];
    m.proximaRodada();
    jogarRodada(m);
    expect(m.rodadaAtual()).toBe(3);
    expect(m.ehUltimaRodada()).toBe(true);
    const r3 = m.partidasDaRodada(3);
    expect(r3.some((p) => participa(p, a) || participa(p, b))).toBe(false);
    expect(jogos(r3)).toHaveLength(1);
    expect([pontos(a), pontos(b)]).toEqual([pa, pb]);
  });

  it('proximaRodada na última rodada lança TORNEIO_NA_ULTIMA_RODADA', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 2 }, jogadores(4));
    m.iniciar();
    jogarAteOFim(m);
    expect(capturarErro(() => m.proximaRodada()).codigo).toBe('TORNEIO_NA_ULTIMA_RODADA');
    expect(m.rodadaAtual()).toBe(2);
  });

  it('proximaRodada depois de finalizar lança TORNEIO_FINALIZADO', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 3 }, jogadores(4));
    m.iniciar();
    jogarRodada(m);
    m.finalizar();
    expect(capturarErro(() => m.proximaRodada()).codigo).toBe('TORNEIO_FINALIZADO');
  });

  it('proximaRodada com resultado limpo em rodada anterior lança RODADA_INCOMPLETA', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 3 }, jogadores(4));
    const [p] = m.iniciar();
    jogarRodada(m);
    m.proximaRodada();
    jogarRodada(m);
    m.limparResultado(p.idPartidaMotor);
    expect(m.rodadaCompleta()).toBe(true);
    expect(capturarErro(() => m.proximaRodada()).codigo).toBe('RODADA_INCOMPLETA');
    expect(m.rodadaAtual()).toBe(2);
  });

  it('proximaRodada com resultado faltando na rodada atual lança RODADA_INCOMPLETA', () => {
    const m = MotorTorneio.criar({ nome: 'S', tipo: 'SUICO', qtdeRodadas: 3 }, jogadores(4));
    m.iniciar();
    expect(capturarErro(() => m.proximaRodada()).codigo).toBe('RODADA_INCOMPLETA');
  });
});
