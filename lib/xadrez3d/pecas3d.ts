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

/** Materiais pretos cuja textura tem detalhes pintados de verde (cabeças do rei, da dama e dos bispos). */
const PRETOS_COM_VERDE = new Set(['King_Black', 'Queen_Black', 'Bishop_Black']);

/**
 * Logo depois de ler a textura, troca os pixels em que o verde domina por um tom escuro da mesma
 * luminância: só o detalhe verde muda, a madeira preta fica como está.
 */
const TROCA_VERDE = /* glsl */ `
{
  vec3 cor = diffuseColor.rgb;
  float verde = cor.g - max(cor.r, cor.b);
  float luz = dot(cor, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = mix(cor, vec3(luz * 0.3), smoothstep(0.015, 0.06, verde));
}`;

/** Deixa pretas as partes verdes das peças pretas do modelo (pedido do clube). */
export function escurecerVerdes(cena: THREE.Object3D) {
  cena.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const materiais = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of materiais as THREE.MeshStandardMaterial[]) {
      if (material.userData.semVerde) continue;
      if (PRETOS_COM_VERDE.has(material.name)) {
        material.userData.semVerde = true;
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>\n${TROCA_VERDE}`,
          );
        };
        material.customProgramCacheKey = () => 'sem-verde';
        material.needsUpdate = true;
      } else if (material.name === 'Pawn_Top_Black') {
        // Vidro fumê: mesma luminância, sem o tom verde.
        material.userData.semVerde = true;
        const { r, g, b } = material.color;
        const luz = 0.299 * r + 0.587 * g + 0.114 * b;
        material.color.setRGB(luz * 0.35, luz * 0.35, luz * 0.35);
      }
    }
  });
}
