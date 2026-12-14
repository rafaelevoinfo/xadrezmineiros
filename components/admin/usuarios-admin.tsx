'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  buscarJogadoresSemContaAcao,
  definirPapelAcao,
  enviarRedefinicaoSenhaAcao,
  vincularContaAcao,
} from '@/app/actions/admin';
import type { JogadorEncontrado } from '@/app/actions/torneio';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Confirmar } from './confirmar';
import { SeletorJogador } from './seletor-jogador';
import { useAcao } from './usar-acao';

export type LinhaUsuario = {
  id: string;
  nome: string;
  email: string;
  admin: boolean;
  jogador: { id: string; nome: string } | null;
};

function VincularJogador({ usuario }: { usuario: LinhaUsuario }) {
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<JogadorEncontrado | null>(null);
  const { pendente, executar } = useAcao();

  function fechar(v: boolean) {
    if (pendente) return;
    setAberto(v);
    if (!v) setEscolhido(null);
  }

  function confirmar() {
    if (!escolhido) return;
    executar(() => vincularContaAcao(usuario.id, escolhido.id), {
      sucesso: 'Conta vinculada ao jogador.',
      aoSucesso: () => fechar(false),
      // Os erros de domínio (inscrição conflitante, jogador já vinculado) viram toast.
      aoErro: () => {
        setAberto(false);
        setEscolhido(null);
      },
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={fechar}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Vincular a jogador
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-titulo text-lg">Vincular a jogador</DialogTitle>
          <DialogDescription>
            Escolha o cadastro antigo de {usuario.nome}. Só aparecem jogadores sem conta.
          </DialogDescription>
        </DialogHeader>
        {escolhido ? (
          <div className="space-y-3 text-sm">
            <p>
              Vincular a conta de <strong>{usuario.nome}</strong> ao jogador{' '}
              <strong>{escolhido.nome}</strong>?
            </p>
            <p className="text-secundario">
              As inscrições de {usuario.nome} serão transferidas para {escolhido.nome}, e o cadastro
              de jogador atual da conta
              {usuario.jogador ? ` (${usuario.jogador.nome})` : ''} será fundido a ele e removido.
              Essa ação não pode ser desfeita.
            </p>
            <DialogFooter>
              <Button variant="outline" disabled={pendente} onClick={() => setEscolhido(null)}>
                Voltar
              </Button>
              <Button disabled={pendente} onClick={confirmar}>
                {pendente ? 'Vinculando…' : 'Confirmar vínculo'}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <SeletorJogador
            buscar={buscarJogadoresSemContaAcao}
            semResultado="Nenhum jogador sem conta encontrado."
            aoEscolher={setEscolhido}
            pendente={pendente}
            rotuloBotao="Escolher"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AcoesUsuario({ u, eu }: { u: LinhaUsuario; eu: boolean }) {
  const router = useRouter();
  const { pendente, executar } = useAcao();

  function enviarRedefinicao(u: LinhaUsuario) {
    executar(() => enviarRedefinicaoSenhaAcao(u.id), {
      sucesso: `Redefinição de senha enviada para ${u.email}.`,
    });
  }

  return (
    <>
      {u.admin ? (
        <Confirmar
          rotulo="Remover admin"
          variante="outline"
          tamanho="sm"
          titulo="Remover papel de admin?"
          descricao={
            eu ? (
              <p>
                Você vai remover o seu próprio acesso de administrador e será redirecionado para a
                página inicial. Só outro admin poderá devolver o acesso.
              </p>
            ) : (
              <p>{u.nome} deixará de ser administrador.</p>
            )
          }
          rotuloConfirmar="Remover admin"
          rotuloPendente="Removendo…"
          destrutivo
          sucesso="Papel de admin removido."
          acao={() => definirPapelAcao(u.id, 'USUARIO')}
          aoSucesso={() => {
            if (eu) router.push('/');
          }}
        />
      ) : (
        <Confirmar
          rotulo="Tornar admin"
          variante="outline"
          tamanho="sm"
          titulo="Tornar administrador?"
          descricao={<p>{u.nome} poderá gerenciar torneios, jogadores e usuários.</p>}
          rotuloConfirmar="Tornar admin"
          rotuloPendente="Salvando…"
          sucesso="Usuário agora é admin."
          acao={() => definirPapelAcao(u.id, 'ADMIN')}
        />
      )}
      <Button variant="outline" size="sm" disabled={pendente} onClick={() => enviarRedefinicao(u)}>
        Enviar redefinição de senha
      </Button>
      <VincularJogador usuario={u} />
    </>
  );
}

function SeloPapel({ admin }: { admin: boolean }) {
  return <Badge variant={admin ? 'default' : 'secondary'}>{admin ? 'Admin' : 'Usuário'}</Badge>;
}

export function UsuariosAdmin({
  usuarios,
  meuId,
  termo = '',
}: {
  usuarios: LinhaUsuario[];
  meuId: string;
  termo?: string;
}) {
  if (usuarios.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
        {termo ? 'Nenhum usuário encontrado.' : 'Nenhum usuário cadastrado.'}
      </p>
    );
  }

  return (
    <>
      {/* No celular, cada usuário vira um cartão em vez de uma linha da tabela. */}
      <ul className="grid gap-3 lg:hidden">
        {usuarios.map((u) => {
          const eu = u.id === meuId;
          return (
            <li key={u.id} className="rounded-xl border border-borda bg-superficie p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">
                    {u.nome}
                    {eu && <span className="ml-1 text-xs font-normal text-secundario">(você)</span>}
                  </p>
                  <p className="text-sm break-all text-secundario">{u.email}</p>
                </div>
                <SeloPapel admin={u.admin} />
              </div>
              <p className="mt-3 text-sm">
                <span className="text-xs text-secundario">Jogador vinculado</span>
                <br />
                {u.jogador?.nome ?? '—'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-borda pt-3 [&>*]:grow">
                <AcoesUsuario u={u} eu={eu} />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="hidden rounded-md border border-borda bg-superficie lg:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>E-mail</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead>Jogador vinculado</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {usuarios.map((u) => {
              const eu = u.id === meuId;
              return (
                <TableRow key={u.id}>
                  <TableCell className="font-medium whitespace-nowrap">
                    {u.nome}
                    {eu && <span className="ml-1 text-xs text-secundario">(você)</span>}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <SeloPapel admin={u.admin} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{u.jogador?.nome ?? '—'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      <AcoesUsuario u={u} eu={eu} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
