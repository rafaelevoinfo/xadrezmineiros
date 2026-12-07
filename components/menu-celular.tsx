'use client';

import { LogInIcon, LogOutIcon, MenuIcon, TrophyIcon, UserRoundIcon } from 'lucide-react';
import Link from 'next/link';
import { useSair } from '@/components/botao-sair';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type Props = {
  logado: boolean;
  admin: boolean;
};

/** Navegação do cabeçalho no celular: um menu suspenso acessível pelo teclado. */
export function MenuCelular({ logado, admin }: Props) {
  const { sair, saindo } = useSair();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Abrir menu"
        className="inline-flex size-10 items-center justify-center rounded-md text-fundo hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dourado"
      >
        <MenuIcon className="size-6" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem asChild>
          <Link href="/torneios">
            <TrophyIcon aria-hidden />
            Torneios
          </Link>
        </DropdownMenuItem>
        {logado ? (
          <DropdownMenuItem asChild>
            <Link href="/perfil">
              <UserRoundIcon aria-hidden />
              Meu perfil
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/entrar">
              <LogInIcon aria-hidden />
              Entrar
            </Link>
          </DropdownMenuItem>
        )}
        {admin && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-secundario">Admin</DropdownMenuLabel>
            <DropdownMenuItem asChild>
              <Link href="/admin/torneios/novo">Novo torneio</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/jogadores">Jogadores</Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/usuarios">Usuários</Link>
            </DropdownMenuItem>
          </>
        )}
        {logado && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={saindo} onSelect={sair}>
              <LogOutIcon aria-hidden />
              {saindo ? 'Saindo…' : 'Sair'}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
