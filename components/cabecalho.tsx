import { ChevronDownIcon } from 'lucide-react';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { BotaoSair } from '@/components/botao-sair';
import { Comunidade } from '@/components/comunidade';
import { IconeUsuario } from '@/components/icones';
import { Logo } from '@/components/logo';
import { MenuCelular } from '@/components/menu-celular';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { obterSessao } from '@/lib/sessao';

/** Link do menu: sublinhado dourado que cresce ao passar o mouse. */
const LINK =
  "relative inline-flex h-[46px] items-center text-[15px] font-semibold text-[#dbe0da] transition-colors after:absolute after:bottom-px after:left-0 after:h-0.5 after:w-full after:origin-center after:scale-x-0 after:bg-dourado after:transition-transform after:duration-300 after:ease-suave after:content-[''] [@media(hover:hover)_and_(pointer:fine)]:hover:text-dourado [@media(hover:hover)_and_(pointer:fine)]:hover:after:scale-x-100";
const PILULA =
  'inline-flex h-11 items-center gap-[9px] rounded-full border border-white/30 px-[15px] text-sm font-semibold transition-[background-color,border-color,transform] active:scale-[.97] min-[801px]:h-[43px] min-[801px]:px-[21px] min-[801px]:text-[15px] [@media(hover:hover)_and_(pointer:fine)]:hover:border-white/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/10';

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

/** Marca: brasão do grupo + "Xadrez" em branco e "Mineiros" em dourado. */
export function Marca({ pequena = false }: { pequena?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="XadrezMineiros — início"
      className="flex min-w-0 items-center gap-1.5 leading-none tracking-[-1px] min-[801px]:gap-2.5"
    >
      <Logo tamanho="sm" className={pequena ? 'h-8' : 'h-9 min-[801px]:h-11'} />
      <span
        className={
          pequena
            ? 'text-[19px] font-bold'
            : 'text-[17px] font-bold min-[381px]:text-[19px] min-[801px]:text-[22px]'
        }
      >
        Xadrez<span className="font-medium text-dourado">Mineiros</span>
      </span>
    </Link>
  );
}

export async function Cabecalho() {
  const sessao = await sessaoOuNula();
  const logado = sessao !== null;
  const admin = sessao?.usuario.papel === 'ADMIN';

  return (
    <header className="relative z-20 border-b border-white/[.12] bg-cabecalho pt-[env(safe-area-inset-top)] text-[#f8f6ed]">
      <div className="relative mx-auto flex h-[68px] w-[89%] max-w-[1216px] items-center justify-between min-[681px]:w-[90%] min-[801px]:h-[78px] min-[1051px]:w-[86%]">
        <Marca />

        <nav
          aria-label="Principal"
          className="absolute left-[55%] hidden -translate-x-1/2 items-center gap-[23px] min-[801px]:flex min-[1051px]:left-1/2 min-[1051px]:gap-[38px]"
        >
          <Link href="/" className={LINK}>
            Início
          </Link>
          <Link href="/torneios" className={LINK}>
            Torneios
          </Link>
          <Comunidade className={`${LINK} cursor-pointer`}>Comunidade</Comunidade>
          {admin && (
            <DropdownMenu>
              <DropdownMenuTrigger className={`${LINK} cursor-pointer gap-1`}>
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
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {logado ? (
            <div className="hidden items-center gap-3 min-[801px]:flex">
              <Link href="/perfil" className={PILULA}>
                <IconeUsuario className="size-[17px]" />
                Meu perfil
              </Link>
              <BotaoSair className="inline-flex cursor-pointer items-center gap-1.5 text-[15px] font-semibold text-[#dbe0da] transition-colors hover:text-dourado disabled:opacity-60" />
            </div>
          ) : (
            <Link href="/entrar" className={PILULA}>
              <IconeUsuario className="size-[17px] max-[380px]:hidden" />
              Entrar
            </Link>
          )}
          <div className="-mr-2 min-[801px]:hidden">
            <MenuCelular logado={logado} admin={admin} />
          </div>
        </div>
      </div>
    </header>
  );
}
