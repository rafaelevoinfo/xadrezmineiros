'use client';

import { HomeIcon, LogOutIcon, TrophyIcon, UserRoundIcon, UsersRoundIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useSair } from '@/components/botao-sair';
import { Comunidade } from '@/components/comunidade';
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
  const [comunidade, setComunidade] = useState(false);
  return (
    <>
      <Comunidade aberto={comunidade} aoMudar={setComunidade} />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Abrir menu"
          className="group inline-flex size-11 items-center justify-center rounded-md text-[#f8f6ed]"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="size-6 fill-none stroke-current [stroke-linecap:round] [stroke-width:1.7]"
          >
            <path
              d="M3 8h18"
              className="origin-center transition-transform duration-250 group-data-[state=open]:translate-y-1 group-data-[state=open]:rotate-45"
            />
            <path
              d="M3 16h18"
              className="origin-center transition-transform duration-250 group-data-[state=open]:-translate-y-1 group-data-[state=open]:-rotate-45"
            />
          </svg>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link href="/">
              <HomeIcon aria-hidden />
              Início
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/torneios">
              <TrophyIcon aria-hidden />
              Torneios
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setComunidade(true)}>
            <UsersRoundIcon aria-hidden />
            Comunidade
          </DropdownMenuItem>
          {logado && (
            <DropdownMenuItem asChild>
              <Link href="/perfil">
                <UserRoundIcon aria-hidden />
                Meu perfil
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
    </>
  );
}
