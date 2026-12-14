export class ErroDominio extends Error {
  readonly codigo: string;

  constructor(codigo: string, mensagem: string) {
    super(mensagem);
    this.name = 'ErroDominio';
    this.codigo = codigo;
  }
}

export type ResultadoAcao<T = void> =
  { ok: true; dados: T } | { ok: false; erro: string; codigo?: string };

/** Converte `ErroDominio` em `{ ok: false }`; qualquer outro erro é relançado. */
export async function executarAcao<T>(fn: () => Promise<T>): Promise<ResultadoAcao<T>> {
  try {
    return { ok: true, dados: await fn() };
  } catch (e) {
    if (e instanceof ErroDominio) return { ok: false, erro: e.message, codigo: e.codigo };
    throw e;
  }
}

/**
 * Mensagens em português para cada código de `ErroDominio` (o teste `tests/unit/erros.test.ts`
 * confere que todo código lançado em `lib/` e `app/` está aqui).
 */
export const mensagensErro: Record<string, string> = {
  NAO_AUTORIZADO: 'Acesso restrito a administradores. Entre com uma conta de organizador.',
  DADOS_INVALIDOS: 'Confira os dados informados.',
  TORNEIO_NAO_ENCONTRADO: 'Torneio não encontrado. Ele pode ter sido excluído.',
  TORNEIO_INICIADO: 'O torneio já começou e isso não pode mais ser alterado.',
  TORNEIO_NAO_INICIADO: 'O torneio ainda não foi iniciado.',
  TORNEIO_FINALIZADO: 'O torneio já foi finalizado.',
  TORNEIO_NA_ULTIMA_RODADA:
    'O torneio já está na última rodada: não há outra rodada a gerar nem como incluir jogador ' +
    'atrasado. Finalize o torneio quando ela terminar.',
  INSCRICOES_FECHADAS: 'As inscrições deste torneio estão fechadas.',
  VAGAS_ESGOTADAS: 'As vagas deste torneio estão esgotadas.',
  CONFLITO_INSCRICAO: 'Muitas inscrições ao mesmo tempo neste torneio. Tente de novo.',
  LIMITE_ABAIXO_DOS_INSCRITOS: 'O limite de vagas não pode ser menor que o número de inscritos.',
  CHECKIN_NAO_LIBERADO: 'O check-in deste torneio ainda não foi liberado.',
  INICIAR_SEM_CHECKIN:
    'Libere o check-in antes de iniciar: só quem fizer check-in entra no emparceiramento.',
  REGULAMENTO_NAO_ACEITO: 'Confirme que leu o regulamento para se inscrever.',
  INSCRICAO_NAO_ENCONTRADA: 'Inscrição não encontrada. Atualize a página.',
  INSCRICAO_CONFLITANTE:
    'A conta e o jogador estão inscritos no mesmo torneio. Resolva a inscrição antes de vincular.',
  JA_INSCRITO: 'Este jogador já está inscrito no torneio.',
  CATEGORIA_NAO_ENCONTRADA: 'Categoria não encontrada. Atualize a página.',
  CATEGORIA_DUPLICADA: 'Já existe uma categoria com esse nome neste torneio.',
  JOGADOR_NAO_ENCONTRADO: 'Jogador não encontrado.',
  JOGADOR_RETIRADO: 'O jogador foi retirado do torneio; a partida dele não pode ser alterada.',
  JOGADOR_COM_INSCRICOES: 'O jogador tem inscrições em torneios e não pode ser excluído.',
  JOGADOR_JA_VINCULADO: 'Este jogador já está vinculado a uma conta.',
  JOGADOR_CRIADO_SEM_INSCRICAO:
    'O jogador foi criado, mas não foi possível inscrevê-lo. Inscreva-o pela busca.',
  PERFIL_INCOMPLETO: 'Complete seu perfil antes de se inscrever.',
  EMAIL_EM_USO: 'Já existe um jogador com este e-mail. Procure-o na busca.',
  CPF_EM_USO: 'Já existe um jogador com este CPF. Procure-o na busca.',
  POUCOS_JOGADORES: 'São necessários ao menos 2 jogadores com check-in para iniciar o torneio.',
  RODADAS_DEMAIS:
    'Rodadas demais para a quantidade de jogadores. No suíço, o número de rodadas pode ser no ' +
    'máximo o de jogadores inscritos menos 2 (ex.: 3 rodadas exigem 5 jogadores). Inscreva mais ' +
    'jogadores, reduza as rodadas ou use pontos corridos.',
  RODADA_INCOMPLETA: 'Ainda há partidas sem resultado nesta rodada.',
  RODADA_JA_GERADA: 'Esta rodada já foi gerada. A página foi atualizada.',
  RODADA_ENCERRADA: 'Só é possível lançar resultados da rodada atual.',
  SEM_EMPARCEIRAMENTO:
    'Não há emparceiramento possível para a próxima rodada sem repetir confrontos. ' +
    'Finalize o torneio.',
  PARTIDA_NAO_ENCONTRADA: 'Partida não encontrada. Atualize a página.',
  PARTIDA_BYE: 'Partida de folga (bye) não recebe resultado.',
  WO_INVALIDO: 'W.O. exige a vitória de um dos jogadores.',
  ATRASADO_SO_SUICO: 'Só é possível incluir jogador atrasado em torneio suíço.',
  USUARIO_NAO_ENCONTRADO: 'Usuário não encontrado.',
  ULTIMO_ADMIN: 'Não é possível remover o último administrador.',
  ERRO_CADASTRO: 'Não foi possível criar a conta.',
  CADASTRO_INCOMPLETO: 'Sua conta foi criada, mas não conseguimos salvar seus dados.',
};

/** Códigos cuja mensagem original traz o detalhe útil (qual campo, qual motivo). */
const CODIGOS_COM_DETALHE = new Set([
  'DADOS_INVALIDOS',
  'JOGADOR_CRIADO_SEM_INSCRICAO',
  'ERRO_CADASTRO',
  'CADASTRO_INCOMPLETO',
]);

/** Texto para o usuário: o mapa, ou a própria mensagem do erro; nunca vazio. */
export function mensagemErro(codigo: string | undefined, original: string): string {
  if (codigo && CODIGOS_COM_DETALHE.has(codigo) && original) return original;
  return (codigo && mensagensErro[codigo]) || original || 'Não foi possível concluir a operação.';
}
