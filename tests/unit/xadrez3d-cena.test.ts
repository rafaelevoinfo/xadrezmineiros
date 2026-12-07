import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { coletarPecas, escurecerVerdes, posicionar } from '@/lib/xadrez3d/pecas3d';
import { criarSondaWebGL } from '@/lib/xadrez3d/webgl';

/** Como no modelo: Pawn_Top_* é filho de Pawn_Body_*, que fica sob um grupo deslocado. */
function cenaComPeao() {
  const cena = new THREE.Group();
  const grupo = new THREE.Group();
  grupo.position.set(1, 0, 2);
  const corpo = new THREE.Object3D();
  corpo.name = 'Pawn_Body_W5';
  corpo.position.set(0.1, 0, 0.2);
  const topo = new THREE.Object3D();
  topo.name = 'Pawn_Top_W5';
  topo.position.set(0, 0.05, 0);
  corpo.add(topo);
  grupo.add(corpo);
  cena.add(grupo);
  return { cena, corpo, topo };
}

const mundo = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(new THREE.Vector3());
};

describe('peças da cena 3D', () => {
  it('o topo do peão acompanha o corpo no mesmo quadro', () => {
    const { cena, corpo, topo } = cenaComPeao();
    const [peca] = coletarPecas(cena);
    const antes = mundo(topo);
    posicionar(peca, 0.5, 0, -0.25, true);
    // Sem atualizar a cena antes (como no useFrame): o topo tem de estar no lugar novo.
    expect(mundo(topo).x).toBeCloseTo(antes.x + 0.5);
    expect(mundo(topo).z).toBeCloseTo(antes.z - 0.25);
    expect(mundo(corpo).x).toBeCloseTo(1.1 + 0.5);
  });

  it('voltar ao deslocamento zero restaura o peão exatamente', () => {
    const { cena, topo } = cenaComPeao();
    const [peca] = coletarPecas(cena);
    const original = mundo(topo);
    posicionar(peca, 0.3, 0.1, 0.3, true);
    posicionar(peca, -0.7, 0, 0.2, true);
    posicionar(peca, 0, 0, 0, true);
    expect(topo.position.toArray()).toEqual([0, 0.05, 0]);
    expect(mundo(topo).distanceTo(original)).toBeLessThan(1e-9);
  });
});

describe('criarSondaWebGL', () => {
  it('testa uma vez só e libera o contexto de teste', () => {
    const loseContext = vi.fn();
    const getContext = vi.fn(() => ({ getExtension: () => ({ loseContext }) }));
    const temWebGL = criarSondaWebGL(() => ({ getContext }) as unknown as HTMLCanvasElement);
    expect(temWebGL()).toBe(true);
    expect(temWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('sem WebGL 2 devolve false', () => {
    const temWebGL = criarSondaWebGL(
      () => ({ getContext: () => null }) as unknown as HTMLCanvasElement,
    );
    expect(temWebGL()).toBe(false);
  });
});

describe('materiais das peças pretas', () => {
  function cenaComMateriais() {
    const cena = new THREE.Group();
    const materiais: Record<string, THREE.MeshPhysicalMaterial> = {};
    for (const nome of [
      'King_Black',
      'Queen_Black',
      'Bishop_Black',
      'King_White',
      'Pawn_Top_Black',
    ]) {
      const m = new THREE.MeshPhysicalMaterial({ name: nome });
      if (nome === 'Pawn_Top_Black') m.color.setRGB(0.3, 0.5, 0.45);
      materiais[nome] = m;
      cena.add(new THREE.Mesh(new THREE.BufferGeometry(), m));
    }
    return { cena, materiais };
  }

  it('troca o verde da textura por preto no rei, na dama e no bispo pretos', () => {
    const { cena, materiais } = cenaComMateriais();
    escurecerVerdes(cena);
    for (const nome of ['King_Black', 'Queen_Black', 'Bishop_Black']) {
      const shader = {
        fragmentShader: 'a\n#include <map_fragment>\nb',
      } as THREE.WebGLProgramParametersWithUniforms;
      materiais[nome].onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      expect(shader.fragmentShader).toMatch(/#include <map_fragment>\n[\s\S]*diffuseColor\.rgb = /);
      expect(materiais[nome].customProgramCacheKey()).toContain('sem-verde');
    }
    expect(materiais.King_White.customProgramCacheKey()).not.toContain('sem-verde');
  });

  it('deixa o vidro do topo dos peões pretos sem tom verde', () => {
    const { cena, materiais } = cenaComMateriais();
    escurecerVerdes(cena);
    const { r, g, b } = materiais.Pawn_Top_Black.color;
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.02);
  });
});
