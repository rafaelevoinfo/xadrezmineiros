import { revalidatePath } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelar, fazerCheckin, inscrever } from '@/app/actions/inscricao';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { criarTorneio, liberarCheckin } from '@/lib/torneio/servico';

vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined, set: () => {} }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

async function logar(sexo: 'M' | 'F' | null) {
  const user = await prisma.user.create({
    data: { id: 'u-insc', name: 'Caio', email: 'caio@x.com' },
  });
  const jogador = await prisma.jogador.create({
    data: {
      nome: 'Caio',
      sexo,
      rating: 1700,
      usuarioId: user.id,
      dataNascimento: new Date('2000-01-01'),
    },
  });
  vi.spyOn(auth.api, 'getSession').mockResolvedValue({
    user,
    session: { id: 's', userId: user.id },
  } as never);
  return jogador;
}

async function novoTorneio(inscricoesAbertas = true, regulamento: string | null = null) {
  const { id } = await criarTorneio({
    nome: 'Aberto',
    descricao: null,
    inscricao: 'Taxa de R$ 20 no Pix.',
    regulamento,
    tipo: 'SUICO',
    qtdeRodadas: 3,
    ritmo: '10+0',
    local: 'Clube XV',
    dataInicio: new Date('2026-12-20T20:00:00Z'),
    inscricoesAbertas,
  });
  return id;
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('inscrever / cancelar', () => {
  it('inscreve o jogador da sessão e revalida a página', async () => {
    const j = await logar('M');
    const id = await novoTorneio();
    expect(await inscrever(id)).toEqual({ ok: true, dados: undefined });
    const tj = await prisma.torneioJogador.findFirstOrThrow({ where: { torneioId: id } });
    expect(tj).toMatchObject({ jogadorId: j.id, ratingInscricao: 1700 });
    expect(revalidatePath).toHaveBeenCalledWith(`/torneios/${id}`);
  });

  it('sem sexo devolve PERFIL_INCOMPLETO', async () => {
    await logar(null);
    const id = await novoTorneio();
    expect(await inscrever(id)).toMatchObject({ ok: false, codigo: 'PERFIL_INCOMPLETO' });
    expect(await prisma.torneioJogador.count()).toBe(0);
  });

  it('não inscreve com inscrições fechadas (porAdmin: false)', async () => {
    await logar('F');
    const id = await novoTorneio(false);
    expect(await inscrever(id)).toMatchObject({ ok: false, codigo: 'INSCRICOES_FECHADAS' });
  });

  it('com regulamento, exige o aceite', async () => {
    await logar('M');
    const id = await novoTorneio(true, '# Regulamento\n\nSem celular na mesa.');
    expect(await inscrever(id)).toMatchObject({ ok: false, codigo: 'REGULAMENTO_NAO_ACEITO' });
    expect(await prisma.torneioJogador.count()).toBe(0);
    expect(await inscrever(id, true)).toEqual({ ok: true, dados: undefined });
    expect(await prisma.torneioJogador.count()).toBe(1);
  });

  it('não aceita valor não booleano como aceite', async () => {
    await logar('M');
    const id = await novoTorneio(true, 'Regras');
    expect(await inscrever(id, 'sim' as unknown as boolean)).toMatchObject({
      codigo: 'REGULAMENTO_NAO_ACEITO',
    });
  });

  it('torneio inexistente ou id inválido', async () => {
    await logar('F');
    expect(await inscrever('nao-existe')).toMatchObject({ codigo: 'TORNEIO_NAO_ENCONTRADO' });
    expect(await inscrever(123 as unknown as string)).toMatchObject({
      codigo: 'TORNEIO_NAO_ENCONTRADO',
    });
  });

  it('cancelar remove a inscrição do jogador da sessão', async () => {
    await logar('M');
    const id = await novoTorneio();
    await inscrever(id);
    expect(await cancelar(id)).toEqual({ ok: true, dados: undefined });
    expect(await prisma.torneioJogador.count()).toBe(0);
  });

  it('fazerCheckin marca e desfaz a presença do jogador da sessão', async () => {
    await logar('M');
    const id = await novoTorneio();
    await inscrever(id);
    expect(await fazerCheckin(id, true)).toMatchObject({ codigo: 'CHECKIN_NAO_LIBERADO' });
    await liberarCheckin(id);
    expect(await fazerCheckin(id, true)).toEqual({ ok: true, dados: undefined });
    expect((await prisma.torneioJogador.findFirstOrThrow()).checkinEm).not.toBeNull();
    expect(await fazerCheckin(id, false)).toEqual({ ok: true, dados: undefined });
    expect((await prisma.torneioJogador.findFirstOrThrow()).checkinEm).toBeNull();
    expect(revalidatePath).toHaveBeenCalledWith(`/torneios/${id}`);
  });

  it('fazerCheckin sem inscrição devolve INSCRICAO_NAO_ENCONTRADA', async () => {
    await logar('M');
    const id = await novoTorneio();
    await liberarCheckin(id);
    expect(await fazerCheckin(id, true)).toMatchObject({ codigo: 'INSCRICAO_NAO_ENCONTRADA' });
  });

  it('sem sessão redireciona para /entrar', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);
    await expect(inscrever('x')).rejects.toThrow('REDIRECT /entrar');
  });
});
