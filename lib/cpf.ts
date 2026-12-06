export function normalizarCpf(s: string): string {
  return s.replace(/\D/g, '');
}

function digito(base: string): number {
  let soma = 0;
  for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

export function cpfValido(s: string): boolean {
  const c = normalizarCpf(s);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const d1 = digito(c.slice(0, 9));
  const d2 = digito(c.slice(0, 9) + d1);
  return c.endsWith(`${d1}${d2}`);
}
