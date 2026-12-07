'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { criarSondaWebGL } from '@/lib/xadrez3d/webgl';

// three.js só é baixado aqui, e só quando o navegador vai mesmo animar.
const CenaTabuleiro = dynamic(() => import('./cena-tabuleiro'), { ssr: false });

type Estado = 'inicial' | 'parado' | 'carregando' | 'pronto' | 'falhou';
type Modo = 'inicial' | 'parado' | 'animar';

const temWebGL = criarSondaWebGL(() => document.createElement('canvas'));

const semInscricao = () => () => {};

function modoDoNavegador(): Modo {
  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return reduzir || !temWebGL() ? 'parado' : 'animar';
}

export function TabuleiroAnimado() {
  // No servidor e na hidratação: 'inicial' (só a imagem parada); no cliente, o modo real.
  const modo = useSyncExternalStore(semInscricao, modoDoNavegador, () => 'inicial' as Modo);
  const [carga, setCarga] = useState<'carregando' | 'pronto' | 'falhou'>('carregando');
  const [visivel, setVisivel] = useState(true);
  const caixa = useRef<HTMLDivElement>(null);
  const estado: Estado = modo === 'animar' ? carga : modo;

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let naTela = true;
    const atualizar = () => setVisivel(naTela && document.visibilityState === 'visible');
    const observador = new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      atualizar();
    });
    observador.observe(el);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      observador.disconnect();
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);

  const usaCena = estado === 'carregando' || estado === 'pronto';
  // A foto fica à vista até a cena 3D estar pronta.
  const animando = estado === 'pronto';

  return (
    <figure className="mx-auto w-full max-w-[560px]">
      <div ref={caixa} data-estado={estado} className="relative aspect-square w-full">
        <Image
          src="/modelos/xadrez-foto.webp"
          alt=""
          // Foto com fundo branco: "multiply" a funde com o creme da página.
          fill
          sizes="(max-width: 1024px) 90vw, 560px"
          priority
          className={cn(
            'object-contain mix-blend-multiply transition-opacity duration-300',
            estado === 'pronto' && 'opacity-0',
          )}
        />
        {usaCena && (
          <div
            className={cn(
              'absolute inset-0 transition-opacity duration-300',
              estado === 'pronto' ? 'opacity-100' : 'opacity-0',
            )}
          >
            <CenaTabuleiro
              ativo={visivel}
              aoCarregar={() => setCarga('pronto')}
              aoFalhar={() => setCarga('falhou')}
            />
          </div>
        )}
        <p className="sr-only">
          {animando
            ? 'Animação: a Partida da Ópera, Morphy, Paris, 1858.'
            : 'Foto: jogo de xadrez de madeira na posição inicial.'}
        </p>
      </div>
      <figcaption className="mt-2 text-center text-xs text-secundario">
        {animando ? (
          <>
            Modelo 3D:{' '}
            <a
              href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ABeautifulGame"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:underline"
            >
              A Beautiful Game — MaterialX Project / Ed Mackey, CC BY 4.0
            </a>
          </>
        ) : (
          <>
            Foto:{' '}
            <a
              href="https://commons.wikimedia.org/wiki/File:Chess_game_Staunton_No._6_perfil_view_2.jpg"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-2 hover:underline"
            >
              Wilfredo Rodríguez, Wikimedia Commons (CC0)
            </a>
          </>
        )}
      </figcaption>
    </figure>
  );
}
