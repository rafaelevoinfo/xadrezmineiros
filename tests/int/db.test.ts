import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';

describe('banco', () => {
  it('cria e lê um jogador', async () => {
    const j = await prisma.jogador.create({ data: { nome: 'Ana', sexo: 'F' } });
    expect((await prisma.jogador.findUnique({ where: { id: j.id } }))?.nome).toBe('Ana');
  });
});
