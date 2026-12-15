import type { Jogador } from '@/generated/prisma/client';
import { formatarTelefone } from '@/lib/telefone';

export type ValoresJogador = {
  nome: string;
  sexo: 'M' | 'F' | null;
  rating: number | null;
  /** "YYYY-MM-DD" */
  dataNascimento: string;
  cpf: string;
  telefone: string;
  cidade: string;
};

export function formatarCpf(cpf: string): string {
  return /^\d{11}$/.test(cpf) ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf;
}

/** Perfil pronto para se inscrever: sexo e data de nascimento preenchidos. */
export function perfilCompleto(
  j: Pick<Jogador, 'sexo' | 'dataNascimento'> | null | undefined,
): boolean {
  return j != null && j.sexo !== null && j.dataNascimento !== null;
}

/** Valores iniciais do formulário de perfil a partir do jogador da sessão. */
export function valoresDoJogador(j: Jogador | null, nomePadrao: string): ValoresJogador {
  return {
    nome: j?.nome ?? nomePadrao,
    sexo: j?.sexo ?? null,
    rating: j?.rating ?? null,
    // Coluna `@db.Date` (meia-noite UTC): a parte de data do ISO é a data certa.
    dataNascimento: j?.dataNascimento ? j.dataNascimento.toISOString().slice(0, 10) : '',
    cpf: j?.cpf ? formatarCpf(j.cpf) : '',
    telefone: j?.telefone ? formatarTelefone(j.telefone) : '',
    cidade: j?.cidade ?? '',
  };
}
