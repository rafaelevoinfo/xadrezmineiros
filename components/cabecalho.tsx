import { ChevronDownIcon, TrophyIcon, UserRoundIcon } from 'lucide-react';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { BotaoSair } from '@/components/botao-sair';
import { Logo } from '@/components/logo';
import { MenuCelular } from '@/components/menu-celular';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { obterSessao } from '@/lib/sessao';

const FOCO =
  'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-dourado';
const LINK = `text-fundo/85 transition-colors hover:text-dourado ${FOCO}`;

/** Sessão para o cabeçalho; se o banco ou a auth falharem, mostra a versão deslogada. */
async function sessaoOuNula() {
  try {
    return await obterSessao();
  } catch (e) {
    // Sinais internos do Next (ex. `headers()` marcando a rota como dinâmica) seguem adiante.
    unstable_rethrow(e);
    console.error('Cabeçalho: falha ao obter a sessão', e);
    return null;
  }
}

export async function Cabecalho() {
  const sessao = await sessaoOuNula();
  const logado = sessao !== null;
  const admin = sessao?.usuario.papel === 'ADMIN';

  return (
    <header className="border-b-4 border-destaque bg-cabecalho text-fundo">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link
          href="/"
          aria-label="XadrezMineiros — início"
          className={`flex min-w-0 items-center gap-3 ${FOCO}`}
        >
          <Logo tamanho="sm" />
          <span className="truncate font-titulo text-lg font-bold tracking-wide">
            XadrezMineiros
          </span>
        </Link>

        <nav aria-label="Principal" className="ml-auto hidden items-center gap-6 text-sm md:flex">
          <Link href="/torneios" className={`inline-flex items-center gap-1.5 ${LINK}`}>
            <TrophyIcon className="size-4" aria-hidden />
            Torneios
          </Link>
          {admin && (
            <DropdownMenu>
              <DropdownMenuTrigger className={`inline-flex items-center gap-1 ${LINK}`}>
                Admin
                <ChevronDownIcon className="size-4" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem asChild>
                  <Link href="/admin/torneios/novo">Novo torneio</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin/jogadores">Jogadores</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/admin/usuarios">Usuários</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {logado ? (
            <>
              <Link href="/perfil" className={`inline-flex items-center gap-1.5 ${LINK}`}>
                <UserRoundIcon className="size-4" aria-hidden />
                Meu perfil
              </Link>
              <BotaoSair
                className={`inline-flex cursor-pointer items-center gap-1.5 disabled:opacity-60 ${LINK}`}
              />
            </>
          ) : (
            <Link
              href="/entrar"
              className={`rounded-md border border-destaque px-3 py-1.5 text-fundo transition-colors hover:bg-destaque ${FOCO}`}
            >
              Entrar
            </Link>
          )}
        </nav>

        <div className="ml-auto md:hidden">
          <MenuCelular logado={logado} admin={admin} />
        </div>
      </div>
    </header>
  );
}
