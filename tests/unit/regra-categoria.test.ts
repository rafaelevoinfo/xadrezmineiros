import { describe, expect, it } from 'vitest';
import { cumpreRegra, descreverRegra, idadeEm } from '@/lib/torneio/regra-categoria';

const nasc = (s: string) => new Date(`${s}T00:00:00Z`);
// 24/01/2027 14h em São Paulo
const inicio = new Date('2027-01-24T17:00:00Z');

describe('idadeEm', () => {
  it('conta a idade completa no dia do torneio', () => {
    expect(idadeEm(nasc('2015-01-24'), inicio)).toBe(12); // aniversário no dia
    expect(idadeEm(nasc('2015-01-25'), inicio)).toBe(11); // faz 12 no dia seguinte
    expect(idadeEm(nasc('2014-12-31'), inicio)).toBe(12);
  });

  it('usa a data de São Paulo, não a UTC', () => {
    // 24/01 às 22h em SP já é 25/01 em UTC
    expect(idadeEm(nasc('2015-01-25'), new Date('2027-01-25T01:00:00Z'))).toBe(11);
  });
});

describe('cumpreRegra', () => {
  const ana = { sexo: 'F' as const, dataNascimento: nasc('2015-03-10') }; // 11 anos
  const beto = { sexo: 'M' as const, dataNascimento: nasc('2009-06-01') }; // 17 anos
  const semDados = { sexo: null, dataNascimento: null };

  it('faixa de idade', () => {
    const sub12 = { idadeMin: null, idadeMax: 12, sexo: null };
    expect(cumpreRegra(sub12, ana, inicio)).toBe(true);
    expect(cumpreRegra(sub12, beto, inicio)).toBe(false);
    expect(cumpreRegra(sub12, semDados, inicio)).toBe(false);
    const juvenil = { idadeMin: 15, idadeMax: 17, sexo: null };
    expect(cumpreRegra(juvenil, beto, inicio)).toBe(true);
    expect(cumpreRegra(juvenil, ana, inicio)).toBe(false);
  });

  it('sexo, sozinho ou com idade', () => {
    expect(cumpreRegra({ idadeMin: null, idadeMax: null, sexo: 'F' }, ana, inicio)).toBe(true);
    expect(cumpreRegra({ idadeMin: null, idadeMax: null, sexo: 'F' }, beto, inicio)).toBe(false);
    expect(cumpreRegra({ idadeMin: null, idadeMax: 12, sexo: 'M' }, ana, inicio)).toBe(false);
  });

  it('categoria sem regra não pega ninguém sozinha', () => {
    expect(cumpreRegra({ idadeMin: null, idadeMax: null, sexo: null }, ana, inicio)).toBe(false);
  });
});

describe('descreverRegra', () => {
  it('monta o texto', () => {
    expect(descreverRegra({ idadeMin: null, idadeMax: 12, sexo: null })).toBe('Até 12 anos');
    expect(descreverRegra({ idadeMin: 15, idadeMax: 17, sexo: 'F' })).toBe(
      '15 a 17 anos · Feminino',
    );
    expect(descreverRegra({ idadeMin: 60, idadeMax: null, sexo: null })).toBe('60 anos ou mais');
    expect(descreverRegra({ idadeMin: null, idadeMax: null, sexo: 'M' })).toBe('Masculino');
    expect(descreverRegra({ idadeMin: null, idadeMax: null, sexo: null })).toBe('Só ajuste manual');
  });
});
