/**
 * Mensagens em português para os erros do Better Auth. Pode ser usado no servidor e no cliente
 * (não importa nada do servidor). Nunca devolve o texto original em inglês.
 */

export const ERRO_GENERICO_AUTH = 'Não foi possível concluir a operação. Tente novamente.';

const MENSAGENS: Record<string, string> = {
  USER_ALREADY_EXISTS: 'Já existe uma conta com este e-mail. Entre ou recupere a senha.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    'Já existe uma conta com este e-mail. Entre ou recupere a senha.',
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  INVALID_EMAIL: 'E-mail inválido.',
  INVALID_PASSWORD: 'Senha inválida.',
  PASSWORD_TOO_SHORT: 'A senha deve ter pelo menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha deve ter no máximo 128 caracteres.',
  INVALID_TOKEN: 'O link de redefinição é inválido ou expirou. Peça um novo.',
  TOKEN_EXPIRED: 'O link de redefinição é inválido ou expirou. Peça um novo.',
  EMAIL_NOT_VERIFIED: 'Confirme seu e-mail antes de entrar.',
  CREDENTIAL_ACCOUNT_NOT_FOUND: 'E-mail ou senha incorretos.',
};

/** Mensagens que o hook `user.create.before` (lib/auth.ts) já escreve em português. */
const MENSAGENS_PROPRIAS = [/^Informe o nome\.$/, /^O nome pode ter no máximo \d+ caracteres\.$/];

export function traduzirErroAuth(
  erro: { code?: string; message?: string; status?: number } | null | undefined,
): string {
  if (!erro) return ERRO_GENERICO_AUTH;
  if (erro.status === 429) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
  if (erro.code && MENSAGENS[erro.code]) return MENSAGENS[erro.code];
  if (erro.message && MENSAGENS_PROPRIAS.some((r) => r.test(erro.message!))) return erro.message;
  return ERRO_GENERICO_AUTH;
}

/**
 * Erro do retorno do login social (`?error=` que o Better Auth põe no `errorCallbackURL`; veja
 * `better-auth/dist/api/routes/callback.mjs`, `redirectOnError`).
 */
export function traduzirErroOAuth(codigo: string | null | undefined): string | null {
  if (!codigo) return null;
  if (codigo === 'account_not_linked') {
    return 'Este e-mail já tem conta com senha. Entre com e-mail e senha.';
  }
  return 'Não foi possível entrar com o Google. Tente novamente.';
}
