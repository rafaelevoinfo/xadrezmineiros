import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const FUSO = 'America/Sao_Paulo';

const fmtData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const fmtDataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatarData(d: Date): string {
  return fmtData.format(d);
}

export function formatarDataHora(d: Date): string {
  return fmtDataHora.format(d).replace(', ', ' ');
}

/** Interpreta "2026-12-06T20:00" (input datetime-local) no fuso America/Sao_Paulo. */
export function lerDataHoraLocal(valor: string): Date {
  return fromZonedTime(valor, FUSO);
}

/** Inverso de `lerDataHoraLocal`: o valor "2026-12-06T20:00" para pré-preencher o datetime-local. */
export function paraDataHoraLocal(d: Date): string {
  return formatInTimeZone(d, FUSO, "yyyy-MM-dd'T'HH:mm");
}

const fmtDataUtc = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'UTC',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Data sem horário (coluna `@db.Date`, guardada em UTC): formata em UTC, nunca em São Paulo. */
export function formatarDataSemFuso(d: Date): string {
  return fmtDataUtc.format(d);
}

const fmtPartes = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  weekday: 'long',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Pedaços da data em São Paulo para o bloco de calendário: "24", "JAN", "Domingo", "14h". */
export function partesData(d: Date): { dia: string; mes: string; diaSemana: string; hora: string } {
  const p = Object.fromEntries(fmtPartes.formatToParts(d).map((x) => [x.type, x.value]));
  const semana = p.weekday.replace('-feira', '');
  return {
    dia: p.day,
    mes: p.month.replace('.', '').toUpperCase(),
    diaSemana: semana.charAt(0).toUpperCase() + semana.slice(1),
    hora: p.minute === '00' ? `${Number(p.hour)}h` : `${Number(p.hour)}h${p.minute}`,
  };
}
