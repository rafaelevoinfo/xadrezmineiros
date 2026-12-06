import { lerDataHoraLocal } from '@/lib/datas';

/**
 * Lê do `FormData` os campos do torneio no formato que `esquemaTorneio` valida. Campos ausentes
 * (desabilitados depois do início) ficam `undefined` e não são alterados; o switch
 * "Inscrições abertas" ausente significa desligado.
 */
export function lerDadosTorneioDoForm(form: FormData) {
  const texto = (campo: string): string | undefined => {
    const v = form.get(campo);
    return typeof v === 'string' ? v : undefined;
  };
  const qtde = texto('qtdeRodadas')?.trim();
  const data = texto('dataInicio')?.trim();
  const descricao = texto('descricao');
  return {
    nome: texto('nome'),
    descricao: descricao === undefined ? undefined : descricao.trim() || null,
    tipo: texto('tipo') as 'SUICO' | 'PONTOS_CORRIDOS' | undefined,
    qtdeRodadas: qtde ? Number(qtde) : undefined,
    ritmo: texto('ritmo'),
    dataInicio: data ? lerDataHoraLocal(data) : undefined,
    inscricoesAbertas: texto('inscricoesAbertas') === 'on',
  };
}
