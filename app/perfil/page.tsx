import type { Metadata } from 'next';
import Link from 'next/link';
import { CartaoTorneio } from '@/components/cartao-torneio';
import { FormularioPerfil } from '@/components/formulario-perfil';
import { valoresDoJogador } from '@/lib/perfil';
import { exigirSessao } from '@/lib/sessao';
import { meusTorneios } from '@/lib/torneio/consultas';

export const metadata: Metadata = { title: 'Meu perfil' };

export default async function Perfil() {
  const sessao = await exigirSessao();
  const torneios = sessao.jogador ? await meusTorneios(sessao.jogador.id) : [];

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-8 pb-16 sm:pt-10 lg:grid-cols-[minmax(0,28rem)_1fr]">
      <section aria-labelledby="meus-dados">
        <h1 id="meus-dados" className="font-titulo text-3xl text-texto">
          Meu perfil
        </h1>
        <div className="mt-6 rounded-md border border-borda bg-superficie p-5 shadow-xs sm:p-6">
          <dl className="mb-5 border-b border-borda pb-4 text-sm">
            <dt className="text-xs tracking-wide text-secundario uppercase">E-mail de login</dt>
            <dd className="mt-0.5 font-medium break-all text-texto">{sessao.usuario.email}</dd>
          </dl>
          <FormularioPerfil valores={valoresDoJogador(sessao.jogador, sessao.usuario.nome)} />
        </div>
      </section>

      <section aria-labelledby="meus-torneios">
        <h2
          id="meus-torneios"
          className="border-b border-borda pb-2 font-titulo text-2xl text-texto lg:mt-1"
        >
          Meus torneios
        </h2>
        {torneios.length === 0 ? (
          <p className="mt-4 rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
            Você ainda não se inscreveu em nenhum torneio.{' '}
            <Link href="/torneios" className="font-medium text-destaque hover:underline">
              Ver torneios
            </Link>
          </p>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {torneios.map((t) => (
              <li key={t.id}>
                <CartaoTorneio torneio={t} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
