import { redirect } from 'next/navigation';
import { exigirAdminPagina } from '@/lib/sessao';

/** Não há painel próprio ainda: a lista de torneios é o ponto de partida do admin. */
export default async function Admin() {
  await exigirAdminPagina('/admin');
  redirect('/torneios');
}
