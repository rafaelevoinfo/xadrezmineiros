import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mensagemErro, mensagensErro } from '@/lib/erros';

const RAIZ = join(import.meta.dirname, '..', '..');

function arquivosTs(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosTs(caminho);
    return /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

/** Códigos lançados com `new ErroDominio('CODIGO', ...)` em `lib/` e `app/`. */
function codigosNoCodigoFonte(): string[] {
  const codigos = new Set<string>();
  for (const arquivo of [...arquivosTs(join(RAIZ, 'lib')), ...arquivosTs(join(RAIZ, 'app'))]) {
    const fonte = readFileSync(arquivo, 'utf8');
    for (const m of fonte.matchAll(/new ErroDominio\(\s*'([A-Z_]+)'/g)) codigos.add(m[1]);
  }
  return [...codigos].sort();
}

describe('mensagensErro', () => {
  const codigos = codigosNoCodigoFonte();

  it('encontra os códigos no código-fonte', () => {
    expect(codigos).toContain('RODADA_JA_GERADA');
    expect(codigos).toContain('SEM_EMPARCEIRAMENTO');
    expect(codigos.length).toBeGreaterThan(20);
  });

  it.each(codigos)('tem mensagem em português para %s', (codigo) => {
    expect(mensagensErro[codigo]).toBeTruthy();
  });

  it('explica a regra de rodadas do suíço em RODADAS_DEMAIS', () => {
    expect(mensagensErro.RODADAS_DEMAIS).toMatch(/menos 2/);
    expect(mensagensErro.POUCOS_JOGADORES).toMatch(/2 jogadores/);
  });
});

describe('mensagemErro', () => {
  it('usa a mensagem do mapa para códigos conhecidos', () => {
    expect(mensagemErro('RODADA_JA_GERADA', 'Esta rodada já foi gerada.')).toBe(
      mensagensErro.RODADA_JA_GERADA,
    );
  });

  it('mantém a mensagem detalhada de DADOS_INVALIDOS', () => {
    expect(mensagemErro('DADOS_INVALIDOS', 'Informe o nome do torneio.')).toBe(
      'Informe o nome do torneio.',
    );
  });

  it('código desconhecido cai na mensagem do próprio erro', () => {
    expect(mensagemErro('OUTRO', 'Algo deu errado aqui.')).toBe('Algo deu errado aqui.');
  });

  it('sem código nem mensagem usa um texto genérico', () => {
    expect(mensagemErro(undefined, '')).toBe('Não foi possível concluir a operação.');
  });
});
