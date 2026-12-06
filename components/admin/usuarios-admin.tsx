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

export function UsuariosAdmin({ usuarios, meuId }: { usuarios: LinhaUsuario[]; meuId: string }) {
  const router = useRouter();
  const { pendente, executar } = useAcao();

  function enviarRedefinicao(u: LinhaUsuario) {
    executar(() => enviarRedefinicaoSenhaAcao(u.id), {
      sucesso: `Redefinição de senha enviada para ${u.email}.`,
    });
  }

  if (usuarios.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
        Nenhum usuário cadastrado.
      </p>
    );
  }

  return (
    <div className="rounded-md border border-borda bg-superficie">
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
                  <Badge variant={u.admin ? 'default' : 'secondary'}>
                    {u.admin ? 'Admin' : 'Usuário'}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">{u.jogador?.nome ?? '—'}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap justify-end gap-2">
                    {u.admin ? (
                      <Confirmar
                        rotulo="Remover admin"
                        variante="outline"
                        tamanho="sm"
                        titulo="Remover papel de admin?"
                        descricao={
                          eu ? (
                            <p>
                              Você vai remover o seu próprio acesso de administrador e será
                              redirecionado para a página inicial. Só outro admin poderá devolver o
                              acesso.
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
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={pendente}
                      onClick={() => enviarRedefinicao(u)}
                    >
                      Enviar redefinição de senha
                    </Button>
                    <VincularJogador usuario={u} />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
