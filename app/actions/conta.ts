'use server';

import { isAPIError } from 'better-auth/api';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { ErroDominio, executarAcao, type ResultadoAcao } from '@/lib/erros';
import { traduzirErroAuth } from '@/lib/erros-auth';
import { lerDadosJogadorDoForm } from '@/lib/formulario-jogador';
import { completarCadastroConta, esquemaJogador, type DadosJogador } from '@/lib/jogadores';
import { exigirSessao } from '@/lib/sessao';

const esquemaLogin = z.object({
  email: z
    .string({ error: 'Informe o e-mail.' })
    .trim()
    .toLowerCase()
    .min(1, 'Informe o e-mail.')
    .max(191, 'O e-mail deve ter no máximo 191 caracteres.')
    .pipe(z.email('E-mail inválido.')),
  senha: z
    .string({ error: 'Informe a senha.' })
    .min(8, 'A senha deve ter pelo menos 8 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
});

function validar<T>(esquema: z.ZodType<T>, dados: unknown): T {
  const r = esquema.safeParse(dados);
  if (!r.success) throw new ErroDominio('DADOS_INVALIDOS', r.error.issues[0].message);
  return r.data;
}

/**
 * Cadastro por e-mail e senha. Valida tudo ANTES de criar a conta (erro comum não deixa conta
 * pela metade). Se a conta foi criada mas os dados do jogador não puderam ser gravados, o
 * usuário já está logado e recebe `CADASTRO_INCOMPLETO` para seguir em `/perfil/completar`.
 */
export async function criarConta(form: FormData): Promise<ResultadoAcao<{ aviso?: string }>> {
  return executarAcao(async () => {
    const jogador = validar(esquemaJogador, lerDadosJogadorDoForm(form));
    const login = validar(esquemaLogin, { email: form.get('email'), senha: form.get('senha') });

    let usuarioId: string;
    try {
      const r = await auth.api.signUpEmail({
        body: { name: jogador.nome, email: login.email, password: login.senha },
        headers: await headers(),
      });
      usuarioId = r.user.id;
    } catch (e) {
      if (isAPIError(e)) {
        const corpo = (e.body ?? {}) as { code?: string; message?: string };
        throw new ErroDominio(
          'ERRO_CADASTRO',
          traduzirErroAuth({ code: corpo.code, message: corpo.message, status: e.statusCode }),
        );
      }
      throw e;
    }

    try {
      return await completarCadastroConta(usuarioId, { ...jogador, email: login.email });
    } catch (e) {
      if (!(e instanceof ErroDominio)) console.error('Falha ao completar o cadastro da conta', e);
      const motivo = e instanceof ErroDominio ? ` ${e.message}` : '';
      throw new ErroDominio(
        'CADASTRO_INCOMPLETO',
        `Sua conta foi criada, mas não conseguimos salvar seus dados.${motivo} Complete seu perfil.`,
      );
    }
  });
}

/** Atualiza os dados do jogador da conta logada. O e-mail de login não muda aqui. */
export async function salvarPerfil(form: FormData): Promise<ResultadoAcao<{ aviso?: string }>> {
  const sessao = await exigirSessao();
  return executarAcao(async () => {
    const dados: DadosJogador = validar(esquemaJogador, lerDadosJogadorDoForm(form));
    const r = await completarCadastroConta(sessao.usuario.id, { ...dados, email: undefined });
    revalidatePath('/perfil');
    return r;
  });
}
