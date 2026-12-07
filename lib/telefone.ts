/** Só os dígitos, sem o 55 do Brasil quando vier com ele: DDD + número (10 ou 11 dígitos). */
export function normalizarTelefone(s: string): string {
  const d = s.replace(/\D/g, '');
  return (d.length === 12 || d.length === 13) && d.startsWith('55') ? d.slice(2) : d;
}

/** Telefone brasileiro com DDD: fixo (10 dígitos) ou celular (11, começando com 9). */
export function telefoneValido(s: string): boolean {
  const t = normalizarTelefone(s);
  if (!/^[1-9]{2}\d{8,9}$/.test(t)) return false;
  return t.length === 10 || t[2] === '9';
}

export function formatarTelefone(t: string): string {
  if (t.length === 11) return t.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (t.length === 10) return t.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return t;
}
