import { formatInTimeZone } from 'date-fns-tz';

const FUSO = 'America/Sao_Paulo';

export type Sexo = 'M' | 'F';

export interface RegraCategoria {
  idadeMin: number | null;
  idadeMax: number | null;
  sexo: Sexo | null;
}

export interface DadosParaCategoria {
  sexo: Sexo | null;
  /** Coluna `@db.Date` (meia-noite UTC). */
  dataNascimento: Date | null;
}

/** Idade completa no dia (em São Paulo) em que o torneio começa. */
export function idadeEm(nascimento: Date, inicioTorneio: Date): number {
  const [a, m, d] = formatInTimeZone(inicioTorneio, FUSO, 'yyyy-MM-dd').split('-').map(Number);
  const an = nascimento.getUTCFullYear();
  const mn = nascimento.getUTCMonth() + 1;
  const dn = nascimento.getUTCDate();
  return a - an - (m < mn || (m === mn && d < dn) ? 1 : 0);
}

/**
 * O jogador cumpre a regra? Sem idade cadastrada, não entra em categoria com faixa de idade;
 * sem sexo cadastrado, não entra em categoria com sexo. Categoria sem regra não pega ninguém
 * sozinha (só por ajuste manual).
 */
export function cumpreRegra(
  regra: RegraCategoria,
  jogador: DadosParaCategoria,
  inicioTorneio: Date,
): boolean {
  const temIdade = regra.idadeMin !== null || regra.idadeMax !== null;
  if (!temIdade && regra.sexo === null) return false;
  if (regra.sexo !== null && jogador.sexo !== regra.sexo) return false;
  if (temIdade) {
    if (!jogador.dataNascimento) return false;
    const idade = idadeEm(jogador.dataNascimento, inicioTorneio);
    if (regra.idadeMin !== null && idade < regra.idadeMin) return false;
    if (regra.idadeMax !== null && idade > regra.idadeMax) return false;
  }
  return true;
}

/** Texto curto da regra: "Até 12 anos · Feminino", "15 a 17 anos", "Só ajuste manual". */
export function descreverRegra(regra: RegraCategoria): string {
  const partes: string[] = [];
  const { idadeMin: min, idadeMax: max } = regra;
  if (min !== null && max !== null)
    partes.push(min === max ? `${min} anos` : `${min} a ${max} anos`);
  else if (max !== null) partes.push(`Até ${max} anos`);
  else if (min !== null) partes.push(`${min} anos ou mais`);
  if (regra.sexo) partes.push(regra.sexo === 'F' ? 'Feminino' : 'Masculino');
  return partes.length ? partes.join(' · ') : 'Só ajuste manual';
}
