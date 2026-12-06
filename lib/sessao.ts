import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Jogador, Papel } from '@/generated/prisma/client';
import { auth } from '@/lib/auth';
import { ErroDominio } from '@/lib/erros';
import { garantirJogador } from '@/lib/vinculo';

export type Sessao = {
  usuario: { id: string; nome: string; email: string; papel: Papel };
  jogador: Jogador | null;
};

/**
 * Sessão do usuário atual (com o jogador vinculado), ou `null` se não estiver logado.
 * Se a conta ficou sem jogador, um é recriado na hora (sem ligar a jogador existente).
 * Envolvida em `cache` do React: o cabeçalho e a página dividem uma consulta por requisição.
 * Fora de uma renderização de Server Components (ex. nos testes) o `cache` não guarda nada.
 */
export const obterSessao = cache(async function obterSessao(): Promise<Sessao | null> {
  const s = await auth.api.getSession({ headers: await headers() });
  if (!s) return null;
  const jogador = await garantirJogador({ ...s.user, emailVerified: false });
  return {
    usuario: {
      id: s.user.id,
      nome: s.user.name,
      email: s.user.email,
      papel: s.user.role === 'ADMIN' ? 'ADMIN' : 'USUARIO',
    },
    jogador,
  };
});

/** Para páginas: exige login, senão redireciona para `/entrar`. */
export async function exigirSessao(): Promise<Sessao> {
  const s = await obterSessao();
  if (!s) redirect('/entrar');
  return s;
}

/**
 * Para server actions: exige papel ADMIN, senão lança `ErroDominio('NAO_AUTORIZADO')`.
 * Nos layouts/páginas, verifique `papel` e use `redirect`.
 */
export async function exigirAdmin(): Promise<Sessao> {
  const s = await obterSessao();
  if (s?.usuario.papel !== 'ADMIN') {
    throw new ErroDominio('NAO_AUTORIZADO', 'Acesso restrito a administradores.');
  }
  return s;
}

/**
 * Para layouts e páginas do admin: sem login vai para `/entrar?voltar=<caminho>`; logado sem
 * papel ADMIN vai para `/`. Chame no layout e no topo de cada página, antes de carregar dados.
 */
export async function exigirAdminPagina(caminho: string): Promise<Sessao> {
  const s = await obterSessao();
  if (!s) redirect(`/entrar?voltar=${encodeURIComponent(caminho)}`);
  if (s.usuario.papel !== 'ADMIN') redirect('/');
  return s;
}
