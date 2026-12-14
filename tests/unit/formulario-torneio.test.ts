import { describe, expect, it } from 'vitest';
import { lerDadosTorneioDoForm } from '@/lib/formulario-torneio';

function form(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

describe('lerDadosTorneioDoForm', () => {
  it('lê todos os campos (data em São Paulo, número e switch)', () => {
    const d = lerDadosTorneioDoForm(
      form({
        nome: ' Aberto ',
        descricao: 'Desc',
        local: 'Clube XV, Rua A, 10',
        inscricao: ' Pix: 31 99999-9999 ',
        regulamento: '# Regulamento\n\n- Item',
        tipo: 'SUICO',
        qtdeRodadas: '5',
        ritmo: '10+0',
        dataInicio: '2026-12-06T20:00',
        inscricoesAbertas: 'on',
      }),
    );
    expect(d).toEqual({
      nome: ' Aberto ',
      descricao: 'Desc',
      local: 'Clube XV, Rua A, 10',
      inscricao: 'Pix: 31 99999-9999',
      regulamento: '# Regulamento\n\n- Item',
      tipo: 'SUICO',
      qtdeRodadas: 5,
      ritmo: '10+0',
      dataInicio: new Date('2026-12-06T23:00:00.000Z'),
      inscricoesAbertas: true,
      classificacaoPublica: false,
    });
  });

  it('campos travados (ausentes) ficam undefined; switch ausente é false; descrição vazia é null', () => {
    const d = lerDadosTorneioDoForm(
      form({ nome: 'X', descricao: '', inscricao: '  ', regulamento: '\n' }),
    );
    expect(d).toEqual({
      nome: 'X',
      descricao: null,
      local: undefined,
      inscricao: null,
      regulamento: null,
      tipo: undefined,
      qtdeRodadas: undefined,
      ritmo: undefined,
      dataInicio: undefined,
      inscricoesAbertas: false,
      classificacaoPublica: false,
    });
    expect(lerDadosTorneioDoForm(form({ classificacaoPublica: 'on' })).classificacaoPublica).toBe(
      true,
    );
  });

  it('limite de vagas: vazio remove, número é lido, ausente não altera', () => {
    expect(lerDadosTorneioDoForm(form({ limiteVagas: ' ' })).limiteVagas).toBeNull();
    expect(lerDadosTorneioDoForm(form({ limiteVagas: '16' })).limiteVagas).toBe(16);
    expect(lerDadosTorneioDoForm(form({})).limiteVagas).toBeUndefined();
  });

  it('número ou data inválidos viram valores que o esquema rejeita', () => {
    const d = lerDadosTorneioDoForm(form({ qtdeRodadas: 'abc', dataInicio: 'xx' }));
    expect(Number.isNaN(d.qtdeRodadas)).toBe(true);
    expect(Number.isNaN(d.dataInicio?.getTime())).toBe(true);
  });
});
