/**
 * Lê do `FormData` os campos de jogador usados no cadastro e no perfil, no formato que
 * `esquemaJogador` valida (rating vira número; vazios ficam para o esquema tratar).
 */
export function lerDadosJogadorDoForm(form: FormData) {
  const texto = (campo: string): string | undefined => {
    const v = form.get(campo);
    return typeof v === 'string' ? v : undefined;
  };
  const rating = texto('rating')?.trim();
  return {
    nome: texto('nome') ?? '',
    sexo: texto('sexo') || undefined,
    rating: rating ? Number(rating) : null,
    dataNascimento: texto('dataNascimento') ?? null,
    cpf: texto('cpf') ?? null,
    telefone: texto('telefone') ?? null,
    cidade: texto('cidade') ?? null,
  };
}
