import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { coletarPecas, posicionar } from '@/lib/xadrez3d/pecas3d';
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
