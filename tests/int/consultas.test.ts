import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';
import {
  listarTorneios,
  meusTorneios,
  minhaInscricao,
  obterTorneioAdmin,
  obterTorneioPublico,
} from '@/lib/torneio/consultas';
import {
  criarTorneio,
  inscreverJogador,
  iniciarTorneio as iniciarTorneioReal,
  lancarResultado,
  liberarCheckin,
  marcarCheckin,
  retirarJogador,
} from '@/lib/torneio/servico';
import { confirmarTodos, inscricaoDe } from '../suporte/checkin';

/** Inicia como antes do check-in: todos os inscritos presentes (ver `confirmarTodos`). */
async function iniciarTorneio(id: string): ReturnType<typeof iniciarTorneioReal> {
  await confirmarTodos(id);
  return iniciarTorneioReal(id);
}

let contador = 0;

async function novoJogador(extra: Record<string, unknown> = {}) {
  return prisma.jogador.create({
    data: { nome: `Jogador ${++contador}`, sexo: 'M', rating: 1000, ...extra },
  });
}

async function novoTorneio(
  nome = 'Torneio',
  tipo: 'SUICO' | 'PONTOS_CORRIDOS' = 'SUICO',
  qtde = 2,
) {
  const { id } = await criarTorneio({
    nome,
    descricao: 'Desc',
    local: 'Clube XV',
    inscricao: 'Pix na hora',
    regulamento: '# Regras',
    tipo,
    qtdeRodadas: qtde,
    ritmo: '10+0',
    dataInicio: new Date('2026-12-20T20:00:00Z'),
    inscricoesAbertas: true,
  });
  return id;
}

describe('consultas de torneio', () => {
  it('obterTorneioPublico não expõe dados privados', async () => {
    const usuario = await prisma.user.create({
      data: { id: 'u-ana', name: 'Ana', email: 'ana@x.com' },
    });
    const ana = await novoJogador({
      nome: 'Ana',
      cpf: '52998224725',
      email: 'ana@x.com',
      sexo: 'F',
      dataNascimento: new Date('1990-05-01'),
      usuarioId: usuario.id,
    });
    const outro = await novoJogador();
    const terceiro = await novoJogador();
    const id = await novoTorneio('Torneio', 'SUICO', 1);
    await inscreverJogador(id, ana.id, { porAdmin: true });
    await inscreverJogador(id, outro.id, { porAdmin: true });
    await inscreverJogador(id, terceiro.id, { porAdmin: true });
    for (const t of [await obterTorneioPublico(id), await obterTorneioAdmin(id)]) {
      expect(t).toMatchObject({
        local: 'Clube XV',
        inscricao: 'Pix na hora',
        regulamento: '# Regras',
      });
      const json = JSON.stringify(t);
      expect(json).toContain('Ana');
      for (const proibido of [
        '52998224725',
        'ana@x.com',
        '"sexo"',
        'dataNascimento',
        '"email"',
        'u-ana',
        'usuarioId',
      ]) {
        expect(json).not.toContain(proibido);
      }
    }
    await iniciarTorneio(id);
    const json = JSON.stringify(await obterTorneioPublico(id));
    expect(json).not.toContain('52998224725');
    expect(json).not.toContain('u-ana');
  });

  it('classificação ordenada por ordem, e por rating antes do início', async () => {
    const id = await novoTorneio();
    const nomes: string[] = [];
    for (const r of [900, 1500, 1200, 1100]) {
      const j = await novoJogador({ rating: r });
      nomes.push(j.nome);
      await inscreverJogador(id, j.id, { porAdmin: true });
    }
    const antes = await obterTorneioPublico(id);
    expect(antes!.classificacao.map((c) => c.rating)).toEqual([1500, 1200, 1100, 900]);
    expect(antes!.classificacao.every((c) => c.desempates === null)).toBe(true);
    expect(antes!.totalRodadas).toBe(2);

    await iniciarTorneio(id);
    const partida = await prisma.partida.findFirstOrThrow({ where: { negrasId: { not: null } } });
    await lancarResultado(partida.id, '1-0');
    const depois = await obterTorneioPublico(id);
    const ordens = await prisma.torneioJogador.findMany({
      where: { torneioId: id },
      orderBy: { ordem: 'asc' },
      select: { id: true },
    });
    expect(depois!.classificacao.map((c) => c.torneioJogadorId)).toEqual(ordens.map((o) => o.id));
    expect(depois!.classificacao.map((c) => c.posicao)).toEqual(
      depois!.classificacao.map((_, i) => i + 1),
    );
    expect(depois!.classificacao[0].desempates).not.toBeNull();
    expect(depois!.totalRodadas).toBe(2);
    expect(depois!.rodadas).toHaveLength(1);
    expect(depois!.rodadas[0].numero).toBe(1);
  });

  it('retirado permanece na classificação com ativo false; admin traz ids', async () => {
    const id = await novoTorneio('T', 'PONTOS_CORRIDOS', 1);
    const js = [await novoJogador(), await novoJogador(), await novoJogador()];
    for (const j of js) await inscreverJogador(id, j.id, { porAdmin: true });
    expect((await obterTorneioPublico(id))!.totalRodadas).toBeNull();
    await iniciarTorneio(id);
    const tj = await prisma.torneioJogador.findFirstOrThrow({ where: { jogadorId: js[0].id } });
    await retirarJogador(id, tj.id);
    const pub = await obterTorneioPublico(id);
    expect(pub!.totalRodadas).toBe(3);
    expect(pub!.classificacao).toHaveLength(3);
    expect(pub!.classificacao.filter((c) => !c.ativo)).toHaveLength(1);
    const adm = await obterTorneioAdmin(id);
    const linha = adm!.classificacao.find((c) => c.torneioJogadorId === tj.id)!;
    expect(linha.jogadorId).toBe(js[0].id);
    expect(linha.ratingInscricao).toBe(1000);
    expect(linha.ativo).toBe(false);
    expect(await obterTorneioPublico('inexistente')).toBeNull();
    expect(await obterTorneioAdmin('inexistente')).toBeNull();
  });

  it("busca sem acento encontra 'Torneio do João'", async () => {
    await novoTorneio('Torneio do João');
    await novoTorneio('Outro');
    const r = await listarTorneios({ busca: 'joao' });
    expect(r.map((t) => t.nome)).toEqual(['Torneio do João']);
  });

  it('listarTorneios sem incluirFinalizados omite FINALIZADO e ordena', async () => {
    const a = await novoTorneio('A');
    const b = await novoTorneio('B');
    const c = await novoTorneio('C');
    const d = await novoTorneio('D');
    await prisma.torneio.update({ where: { id: a }, data: { dataInicio: new Date('2026-12-25') } });
    await prisma.torneio.update({ where: { id: b }, data: { dataInicio: new Date('2026-12-22') } });
    await prisma.torneio.update({
      where: { id: c },
      data: { status: 'FINALIZADO', dataInicio: new Date('2026-01-01') },
    });
    await prisma.torneio.update({
      where: { id: d },
      data: { status: 'EM_ANDAMENTO', dataInicio: new Date('2026-12-30') },
    });
    expect((await listarTorneios({})).map((t) => t.nome)).toEqual(['D', 'B', 'A']);
    expect((await listarTorneios({ incluirFinalizados: true })).map((t) => t.nome)).toEqual([
      'D',
      'B',
      'A',
      'C',
    ]);
  });

  it('minhaInscricao e meusTorneios', async () => {
    const j = await novoJogador();
    const x = await novoJogador();
    const t1 = await novoTorneio('T1');
    await novoTorneio('T2');
    await inscreverJogador(t1, j.id, { porAdmin: true });
    await inscreverJogador(t1, x.id, { porAdmin: true });
    expect(await minhaInscricao(t1, j.id)).toEqual({ checkin: false });
    expect(await minhaInscricao(t1, 'nao-existe')).toBeNull();
    const meus = await meusTorneios(j.id);
    expect(meus.map((t) => t.nome)).toEqual(['T1']);
    expect(meus[0].qtdeInscritos).toBe(2);
  });
});

describe('check-in nas consultas', () => {
  it('ausentes saem da classificação e vêm em `ausentes`; check-in aparece no DTO', async () => {
    const id = await novoTorneio('Com ausente', 'PONTOS_CORRIDOS', 1);
    const js = [await novoJogador(), await novoJogador(), await novoJogador()];
    for (const j of js) await inscreverJogador(id, j.id, { porAdmin: true });
    await liberarCheckin(id);
    await marcarCheckin(id, await inscricaoDe(id, js[0].id), true);
    await marcarCheckin(id, await inscricaoDe(id, js[1].id), true);
    const antes = await obterTorneioPublico(id);
    expect(antes?.checkinLiberado).toBe(true);
    expect(antes?.classificacao.filter((j) => j.checkin)).toHaveLength(2);
    await iniciarTorneioReal(id);
    const t = await obterTorneioPublico(id);
    expect(t?.classificacao).toHaveLength(2);
    expect(t?.ausentes).toHaveLength(1);
    expect(t?.classificacao.map((j) => j.posicao)).toEqual([1, 2]);
    expect(JSON.stringify(t?.ausentes)).not.toContain('jogadorId');
    expect(await minhaInscricao(id, js[0].id)).toEqual({ checkin: true });
    expect(await minhaInscricao(id, 'nao-inscrito')).toBeNull();
  });
});
