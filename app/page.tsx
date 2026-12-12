import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import type { CSSProperties } from 'react';
import { IconeSeta, IconeWhatsApp, Xadrezinho } from '@/components/icones';
import { ListaTorneios } from '@/components/lista-torneios';
import { LINK_WHATSAPP } from '@/components/redes-sociais';
import { listarTorneios } from '@/lib/torneio/consultas';
import fotoTopo from '@/public/inicio/hero.webp';

const LIMITE = 6;

const BOTAO =
  'group inline-flex min-h-[49px] flex-1 items-center justify-center gap-[7px] rounded-full px-[7px] text-[13px] font-bold tracking-[-0.12px] whitespace-nowrap transition-[background-color,border-color,box-shadow,transform] duration-250 ease-suave active:scale-[.97] min-[381px]:text-sm min-[681px]:min-h-[52px] min-[681px]:flex-none min-[681px]:gap-2.5 min-[681px]:px-[17px] min-[801px]:px-[25px] min-[801px]:text-[15px]';
const SETA =
  'size-[18px] transition-transform duration-300 ease-suave group-hover:translate-x-1 min-[681px]:size-5';

const ordem = (n: number) => ({ '--n': n }) as CSSProperties;

export default async function Inicio() {
  // Página dinâmica: o `next build` não consulta o banco.
  await connection();
  const proximos = (await listarTorneios({})).filter((t) => t.status === 'CRIADO');

  return (
    <>
      <section
        aria-labelledby="chamada"
        className="relative isolate overflow-hidden bg-[#091b11] text-[#fcf9f0] min-[681px]:bg-[#04120a]"
      >
        <Image
          src={fotoTopo}
          alt=""
          priority
          sizes="100vw"
          placeholder="blur"
          className="absolute inset-x-0 bottom-0 -z-20 h-[clamp(244px,65vw,340px)] w-full origin-[72%_center] animate-focar object-cover object-[85%_center] min-[681px]:top-0 min-[681px]:h-full min-[681px]:origin-center min-[681px]:object-[60%_center] min-[801px]:object-[57%_center] min-[1051px]:object-[65%_center]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-[clamp(244px,65vw,340px)] bg-[linear-gradient(#091b11,transparent_24%),linear-gradient(90deg,#08170e55,transparent_70%)] min-[681px]:top-0 min-[681px]:h-full min-[681px]:bg-[linear-gradient(90deg,#07190ff2,#08190fb5_32%,#0a1d1110_66%,transparent)]"
        />
        <div className="mx-auto flex w-[89%] max-w-[1216px] flex-col items-start justify-center pt-[39px] pb-[calc(clamp(244px,65vw,340px)+9px)] min-[681px]:min-h-[430px] min-[681px]:w-[90%] min-[681px]:py-[45px] min-[801px]:min-h-[max(484px,40vw)] min-[801px]:pt-14 min-[801px]:pb-[62px] min-[1051px]:w-[86%] [&>*]:animate-subir [&>*]:atraso-ordem">
          <p className="flex items-center gap-3 text-[10.5px] font-bold tracking-[1.75px] text-dourado uppercase min-[681px]:text-xs min-[681px]:tracking-[2.25px]">
            <Xadrezinho />
            Mineiros • Goiás
          </p>
          <h1
            id="chamada"
            style={ordem(1)}
            className="mt-6 mb-[13px] text-[clamp(34px,11.1vw,65px)] leading-[1.02] min-[681px]:text-[7.6vw] min-[801px]:mt-[29px] min-[801px]:mb-[17px] min-[801px]:text-[clamp(64px,6.25vw,96px)] min-[801px]:leading-[.99]"
          >
            Seu próximo lance
            <br />
            <em className="font-[440] text-dourado">começa aqui.</em>
          </h1>
          <p
            style={ordem(2)}
            className="max-w-[28em] text-base leading-[1.55] font-normal tracking-[-0.15px] text-pretty text-[#d7ded7] min-[681px]:max-w-[49vw] min-[801px]:text-[clamp(17px,1.35vw,20px)] min-[1051px]:max-w-[26em]"
          >
            Encontre parceiros de jogo, participe de torneios e evolua com a comunidade de xadrez de
            Mineiros.
          </p>
          <div
            style={ordem(3)}
            className="mt-[23px] flex w-full max-w-[395px] gap-2.5 min-[681px]:w-auto min-[681px]:max-w-none min-[801px]:mt-[33px] min-[801px]:gap-3.5"
          >
            <Link
              href="#torneios"
              className={`${BOTAO} bg-dourado text-[#102116] [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[#ffdb9f] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[0_5px_22px_#efbd702e]`}
            >
              Ver torneios
              <IconeSeta className={`${SETA} max-[380px]:hidden`} />
            </Link>
            <a
              href={LINK_WHATSAPP}
              target="_blank"
              rel="noopener noreferrer"
              className={`${BOTAO} border border-white/40 bg-white/[.02] [@media(hover:hover)_and_(pointer:fine)]:hover:border-white/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10`}
            >
              <IconeWhatsApp className="size-[18px] min-[681px]:size-5" />
              Entrar no grupo
            </a>
          </div>
        </div>
      </section>

      <section
        id="torneios"
        aria-labelledby="agenda"
        className="mx-auto w-[89%] max-w-[1216px] scroll-mt-4 pt-[34px] pb-[42px] min-[681px]:w-[90%] min-[681px]:pt-[54px] min-[681px]:pb-[74px] min-[1051px]:w-[86%]"
      >
        <div className="mb-[15px] flex items-center justify-between gap-1.5 min-[681px]:mb-[26px] min-[681px]:gap-3.5">
          <h2
            id="agenda"
            className="pt-[.13em] text-[22px] leading-[1.08] min-[381px]:text-[clamp(24px,6.85vw,36px)] min-[681px]:text-[clamp(36px,3.4vw,54px)]"
          >
            Próximos torneios
          </h2>
          <Link
            href="/torneios"
            className="group inline-flex min-h-11 shrink-0 items-center gap-[5px] text-xs font-bold whitespace-nowrap text-destaque min-[381px]:text-[13px] min-[681px]:gap-2.5 min-[681px]:text-[15px]"
          >
            Ver todos
            <IconeSeta className="size-4 transition-transform duration-300 ease-suave group-hover:translate-x-1 min-[681px]:size-5" />
          </Link>
        </div>
        <ListaTorneios
          torneios={proximos.slice(0, LIMITE)}
          vazio="Nenhum torneio agendado por enquanto. Fale com o grupo para saber do próximo encontro."
        />
      </section>
    </>
  );
}
