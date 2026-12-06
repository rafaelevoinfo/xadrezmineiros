import { NextResponse, type NextRequest } from 'next/server';
import { CABECALHO_CAMINHO } from '@/lib/redirecionamento';

/**
 * Só repassa o caminho da área do admin (layouts não recebem a URL). Não decide acesso: quem
 * barra é `exigirAdminPagina` no layout e nas páginas, e `exigirAdmin` nas actions.
 */
export function proxy(request: NextRequest) {
  const cabecalhos = new Headers(request.headers);
  cabecalhos.set(CABECALHO_CAMINHO, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers: cabecalhos } });
}

export const config = { matcher: ['/admin/:path*'] };
