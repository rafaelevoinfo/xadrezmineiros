'use client';

import { Environment, Lightformer, useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { mapearCasas, type Tabuleiro } from '@/lib/xadrez3d/casas';
import {
  LANCES,
  POSICAO_INICIAL,
  posicaoNoLance,
  type Casa,
  type IdPeca,
  type Posicao,
} from '@/lib/xadrez3d/partida';
import { estadoNoTempo } from '@/lib/xadrez3d/tempo';

const URL_MODELO = '/modelos/xadrez.glb';
/** Uma volta completa da câmera a cada 90 s de animação. */
const VELOCIDADE_ORBITA = (2 * Math.PI) / 90;
const ELEVACAO = THREE.MathUtils.degToRad(40);

type Props = {
  ativo: boolean;
  /** Congela no instante 0 com a câmera no ângulo inicial (para gerar a imagem parada). */
  congelado?: boolean;
  aoCarregar: () => void;
  aoFalhar: () => void;
};

type Peca = {
  id: IdPeca;
  objetos: { obj: THREE.Object3D; origemMundo: THREE.Vector3 }[];
  /** Onde a peça está no modelo (que vem montado numa posição de meio de jogo). */
  noModelo: { x: number; z: number };
};

const ehPeca = /^(King|Queen)_[WB]$|^(Castle|Knight|Bishop)_[WB][12]$|^Pawn_(Body|Top)_[WB][1-8]$/;
const idDaPeca = (nome: string) => nome.replace(/^Pawn_(Body|Top)_/, 'Pawn_');
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function prepararCena(cena: THREE.Object3D): {
  pecas: Peca[];
  tabuleiro: Tabuleiro;
  passo: number;
} {
  cena.updateMatrixWorld(true);
  const porId = new Map<IdPeca, Peca['objetos']>();
  cena.traverse((obj) => {
    if (!ehPeca.test(obj.name)) return;
    const id = idDaPeca(obj.name);
    const lista = porId.get(id) ?? [];
    lista.push({ obj, origemMundo: obj.getWorldPosition(new THREE.Vector3()) });
    porId.set(id, lista);
  });
  const tabuleiro = mapearCasas(
    [...porId].map(([id, objs]) => ({ id, x: objs[0].origemMundo.x, z: objs[0].origemMundo.z })),
  );
  const pecas = [...porId].map(([id, objetos]) => ({
    id,
    objetos,
    noModelo: { x: objetos[0].origemMundo.x, z: objetos[0].origemMundo.z },
  }));
  const a1 = tabuleiro.centro('a1');
  const a2 = tabuleiro.centro('a2');
  return { pecas, tabuleiro, passo: Math.hypot(a2.x - a1.x, a2.z - a1.z) };
}

const deslocamento = new THREE.Vector3();
const alvo = new THREE.Vector3();
const mira = new THREE.Vector3();

/** Coloca a peça com o deslocamento (em coordenadas do mundo) desde onde ela está no modelo. */
function posicionar(peca: Peca, dx: number, dy: number, dz: number, visivel: boolean) {
  for (const { obj, origemMundo } of peca.objetos) {
    obj.visible = visivel;
    alvo.copy(origemMundo).add(deslocamento.set(dx, dy, dz));
    obj.position.copy(obj.parent ? obj.parent.worldToLocal(alvo) : alvo);
  }
}

function Partida({ ativo, congelado, aoCarregar }: Omit<Props, 'aoFalhar'>) {
  const { scene } = useGLTF(URL_MODELO, false, true);
  const camera = useThree((s) => s.camera);
  const { pecas, tabuleiro, passo } = useMemo(() => prepararCena(scene), [scene]);
  const posicoes = useMemo(
    () => Array.from({ length: LANCES.length + 1 }, (_, n) => posicaoNoLance(POSICAO_INICIAL, n)),
    [],
  );
  const tempo = useRef(0);
  const avisou = useRef(false);

  // Centro do tabuleiro e direção "do lado das brancas" para posicionar a câmera.
  const geometria = useMemo(() => {
    const a1 = tabuleiro.centro('a1');
    const h8 = tabuleiro.centro('h8');
    const e1 = tabuleiro.centro('e1');
    const e8 = tabuleiro.centro('e8');
    const alturaTabuleiro = pecas[0]?.objetos[0].origemMundo.y ?? 0;
    const centro = new THREE.Vector3((a1.x + h8.x) / 2, alturaTabuleiro, (a1.z + h8.z) / 2);
    const anguloBrancas = Math.atan2(e1.x - e8.x, e1.z - e8.z);
    return { centro, anguloBrancas, raio: passo * 22.5 };
  }, [tabuleiro, passo, pecas]);

  // Ao desmontar, devolve as peças às casas iniciais (o modelo fica em cache no useGLTF).
  useEffect(() => () => pecas.forEach((p) => posicionar(p, 0, 0, 0, true)), [pecas]);

  useFrame((_, delta) => {
    if (ativo && !congelado) tempo.current += Math.min(delta, 0.1);
    const { lance, progresso, pausado } = estadoNoTempo(tempo.current);
    const antes: Posicao = posicoes[lance];
    const emJogo = !pausado ? LANCES[lance] : undefined;
    const casaAtual = new Map(Object.entries(antes).map(([casa, id]) => [id, casa as Casa]));

    for (const peca of pecas) {
      const inicial = peca.noModelo;
      const casa = casaAtual.get(peca.id);
      if (!casa) {
        posicionar(peca, 0, 0, 0, false);
        continue;
      }
      const onde = tabuleiro.centro(casa);
      let x = onde.x;
      let z = onde.z;
      let y = 0;
      let visivel = true;
      const movimento = emJogo?.movimentos.find((m) => m.de === casa);
      if (movimento) {
        const destino = tabuleiro.centro(movimento.para);
        const p = suave(progresso);
        x += (destino.x - x) * p;
        z += (destino.z - z) * p;
        y = Math.sin(Math.PI * p) * passo * 0.6;
      } else if (emJogo?.captura === casa && progresso > 0.5) {
        const afundar = (progresso - 0.5) * 2;
        y = -afundar * passo * 1.2;
        visivel = afundar < 0.95;
      }
      posicionar(peca, x - inicial.x, y, z - inicial.z, visivel);
    }

    const angulo =
      geometria.anguloBrancas + 0.5 + (congelado ? 0 : tempo.current * VELOCIDADE_ORBITA);
    camera.position.set(
      geometria.centro.x + Math.sin(angulo) * Math.cos(ELEVACAO) * geometria.raio,
      geometria.centro.y + Math.sin(ELEVACAO) * geometria.raio,
      geometria.centro.z + Math.cos(angulo) * Math.cos(ELEVACAO) * geometria.raio,
    );
    // Mira um pouco à frente do centro, para o tabuleiro (e não a borda de mármore) encher o quadro.
    mira.set(
      geometria.centro.x + Math.sin(angulo) * geometria.raio * 0.08,
      geometria.centro.y,
      geometria.centro.z + Math.cos(angulo) * geometria.raio * 0.08,
    );
    camera.lookAt(mira);

    if (!avisou.current) {
      avisou.current = true;
      requestAnimationFrame(aoCarregar);
    }
  });

  return <primitive object={scene} />;
}

class LimiteDeErro extends Component<
  { aoFalhar: () => void; children: ReactNode },
  { erro: boolean }
> {
  state = { erro: false };
  static getDerivedStateFromError() {
    return { erro: true };
  }
  componentDidCatch() {
    this.props.aoFalhar();
  }
  render() {
    return this.state.erro ? null : this.props.children;
  }
}

export default function CenaTabuleiro({ ativo, congelado, aoCarregar, aoFalhar }: Props) {
  return (
    <LimiteDeErro aoFalhar={aoFalhar}>
      <Canvas
        frameloop={ativo || congelado ? 'always' : 'never'}
        dpr={[1, 1.75]}
        camera={{ fov: 30, near: 0.01, far: 100 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: congelado }}
        aria-hidden
      >
        <ambientLight intensity={0.25} />
        <directionalLight position={[2, 4, 1.5]} intensity={1.6} color="#ffe2b8" />
        <Suspense fallback={null}>
          <Partida ativo={ativo} congelado={congelado} aoCarregar={aoCarregar} />
          <Environment resolution={128}>
            <Lightformer
              form="rect"
              intensity={2.5}
              color="#fff1dc"
              position={[0, 5, -2]}
              scale={[10, 4, 1]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="rect"
              intensity={1.2}
              color="#ffd9a3"
              position={[-5, 2, 3]}
              scale={[6, 3, 1]}
              target={[0, 0, 0]}
            />
            <Lightformer
              form="ring"
              intensity={0.8}
              color="#ffffff"
              position={[5, 3, 2]}
              scale={3}
              target={[0, 0, 0]}
            />
          </Environment>
        </Suspense>
      </Canvas>
    </LimiteDeErro>
  );
}
