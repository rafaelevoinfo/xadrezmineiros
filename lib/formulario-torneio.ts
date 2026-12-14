import { lerDataHoraLocal } from '@/lib/datas';

/**
 * Lê do `FormData` os campos do torneio no formato que `esquemaTorneio` valida. Campos ausentes
 * (desabilitados depois do início) ficam `undefined` e não são alterados; os switches
 * ("Inscrições abertas", "Classificação visível") ausentes significam desligado.
 */
export function lerDadosTorneioDoForm(form: FormData) {
  const texto = (campo: string): string | undefined => {
    const v = form.get(campo);
    return typeof v === 'string' ? v : undefined;
  };
  const qtde = texto('qtdeRodadas')?.trim();
  const data = texto('dataInicio')?.trim();
  const limite = texto('limiteVagas')?.trim();
  const opcional = (campo: string) => {
    const v = texto(campo);
    return v === undefined ? undefined : v.trim() || null;
  };
  return {
    nome: texto('nome'),
    descricao: opcional('descricao'),
    local: texto('local'),
    inscricao: opcional('inscricao'),
    regulamento: opcional('regulamento'),
    tipo: texto('tipo') as 'SUICO' | 'PONTOS_CORRIDOS' | undefined,
    qtdeRodadas: qtde ? Number(qtde) : undefined,
    ritmo: texto('ritmo'),
    dataInicio: data ? lerDataHoraLocal(data) : undefined,
    inscricoesAbertas: texto('inscricoesAbertas') === 'on',
    classificacaoPublica: texto('classificacaoPublica') === 'on',
    // Ausente (campo travado) não altera; vazio remove o limite.
    limiteVagas: limite === undefined ? undefined : limite === '' ? null : Number(limite),
  };
}
