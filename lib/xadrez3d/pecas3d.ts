import * as THREE from 'three';
import type { IdPeca } from './partida';

export type Peca = {
  id: IdPeca;
  objetos: { obj: THREE.Object3D; origemMundo: THREE.Vector3 }[];
  /** Onde a peça está no modelo (que vem montado numa posição de meio de jogo). */
  noModelo: { x: number; z: number };
};

const ehPeca = /^(King|Queen)_[WB]$|^(Castle|Knight|Bishop)_[WB][12]$|^Pawn_(Body|Top)_[WB][1-8]$/;
const idDaPeca = (nome: string) => nome.replace(/^Pawn_(Body|Top)_/, 'Pawn_');

/** Encontra as 32 peças do modelo e guarda onde cada uma está no espaço do mundo. */
export function coletarPecas(cena: THREE.Object3D): Peca[] {
  cena.updateMatrixWorld(true);
  const porId = new Map<IdPeca, Peca['objetos']>();
  cena.traverse((obj) => {
    if (!ehPeca.test(obj.name)) return;
    const id = idDaPeca(obj.name);
    const lista = porId.get(id) ?? [];
    lista.push({ obj, origemMundo: obj.getWorldPosition(new THREE.Vector3()) });
    porId.set(id, lista);
  });
  return [...porId].map(([id, objetos]) => ({
    id,
    objetos,
    noModelo: { x: objetos[0].origemMundo.x, z: objetos[0].origemMundo.z },
  }));
}

const deslocamento = new THREE.Vector3();
const alvo = new THREE.Vector3();

/** Coloca a peça com o deslocamento (em coordenadas do mundo) desde onde ela está no modelo. */
export function posicionar(peca: Peca, dx: number, dy: number, dz: number, visivel: boolean) {
  for (const { obj, origemMundo } of peca.objetos) {
    obj.visible = visivel;
    alvo.copy(origemMundo).add(deslocamento.set(dx, dy, dz));
    obj.position.copy(obj.parent ? obj.parent.worldToLocal(alvo) : alvo);
  }
}
