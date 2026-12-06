import { describe, expect, it } from 'vitest';
import { traduzirErroAuth, traduzirErroOAuth } from '@/lib/erros-auth';

describe('traduzirErroAuth', () => {
  it.each([
    ['USER_ALREADY_EXISTS', 'Já existe uma conta com este e-mail'],
    ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'Já existe uma conta com este e-mail'],
    ['INVALID_EMAIL_OR_PASSWORD', 'E-mail ou senha incorretos.'],
    ['INVALID_EMAIL', 'E-mail inválido.'],
    ['PASSWORD_TOO_SHORT', 'pelo menos 8 caracteres'],
    ['PASSWORD_TOO_LONG', 'no máximo 128 caracteres'],
    ['INVALID_TOKEN', 'inválido ou expirou'],
    ['TOKEN_EXPIRED', 'inválido ou expirou'],
  ])('%s vira mensagem em português', (code, trecho) => {
    expect(traduzirErroAuth({ code, message: 'English text' })).toContain(trecho);
  });

  it('mantém as mensagens em português do hook de cadastro', () => {
    expect(traduzirErroAuth({ message: 'Informe o nome.' })).toBe('Informe o nome.');
    expect(traduzirErroAuth({ message: 'O nome pode ter no máximo 191 caracteres.' })).toBe(
      'O nome pode ter no máximo 191 caracteres.',
    );
  });

  it('limite de tentativas (429)', () => {
    expect(traduzirErroAuth({ status: 429 })).toContain('Muitas tentativas');
  });

  it('nunca devolve texto cru em inglês', () => {
    expect(traduzirErroAuth({ code: 'SOMETHING_ELSE', message: 'Failed to create user' })).toBe(
      'Não foi possível concluir a operação. Tente novamente.',
    );
    expect(traduzirErroAuth(null)).toBe('Não foi possível concluir a operação. Tente novamente.');
  });
});

describe('traduzirErroOAuth', () => {
  it('account_not_linked explica que a conta usa senha', () => {
    expect(traduzirErroOAuth('account_not_linked')).toBe(
      'Este e-mail já tem conta com senha. Entre com e-mail e senha.',
    );
  });

  it('outros erros viram mensagem genérica', () => {
    expect(traduzirErroOAuth('internal_server_error')).toBe(
      'Não foi possível entrar com o Google. Tente novamente.',
    );
  });

  it('sem erro, nada', () => {
    expect(traduzirErroOAuth(undefined)).toBeNull();
    expect(traduzirErroOAuth('')).toBeNull();
  });
});
