import type { ReactNode } from 'react';
import { SearchIcon } from 'lucide-react';
import { excluirJogadorAcao } from '@/app/actions/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { ValoresJogador } from '@/lib/perfil';
import { cn } from '@/lib/utils';
import { Confirmar } from './confirmar';
import { FormJogador } from './form-jogador';

export type LinhaJogador = {
  id: string;
  valores: ValoresJogador;
  email: string;
  /** Nascimento já formatado ("dd/mm/aaaa") ou vazio. */
  nascimento: string;
  temConta: boolean;
};

const SEXO = { M: 'Masculino', F: 'Feminino' } as const;

function AcoesJogador({ j }: { j: LinhaJogador }) {
  return (
    <>
      <FormJogador jogadorId={j.id} valores={j.valores} email={j.email} />
      <Confirmar
        rotulo="Excluir"
        variante="outline"
        tamanho="sm"
        titulo="Excluir jogador?"
        descricao={
          <p>
            {j.valores.nome} será removido. Jogadores com inscrições em torneios não podem ser
            excluídos.
          </p>
        }
        rotuloConfirmar="Excluir"
        rotuloPendente="Excluindo…"
        destrutivo
        sucesso="Jogador excluído."
        acao={excluirJogadorAcao.bind(null, j.id)}
      />
    </>
  );
}

/** Par rótulo/valor do cartão do celular. */
function Campo({
  rotulo,
  children,
  className,
}: {
  rotulo: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-xs text-secundario">{rotulo}</dt>
      <dd className="break-words tabular-nums">{children}</dd>
    </div>
  );
}

/** No celular, cada jogador vira um cartão em vez de uma linha da tabela. */
function CartoesJogadores({ jogadores }: { jogadores: LinhaJogador[] }) {
  return (
    <ul className="grid gap-3 lg:hidden">
      {jogadores.map((j) => (
        <li key={j.id} className="rounded-xl border border-borda bg-superficie p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold break-words">{j.valores.nome}</p>
              <p className="text-sm text-secundario">
                {j.valores.sexo ? SEXO[j.valores.sexo] : 'Sexo não informado'}
                {' · '}
                <span className="tabular-nums">Rating {j.valores.rating ?? '—'}</span>
              </p>
            </div>
            {j.temConta && (
              <Badge variant="secondary" className="shrink-0">
                Tem conta
              </Badge>
            )}
          </div>
          {(j.email || j.valores.telefone || j.nascimento || j.valores.cpf) && (
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {j.email && (
                <Campo rotulo="E-mail" className="col-span-2">
                  {j.email}
                </Campo>
              )}
              {j.valores.telefone && <Campo rotulo="Telefone">{j.valores.telefone}</Campo>}
              {j.nascimento && <Campo rotulo="Nascimento">{j.nascimento}</Campo>}
              {j.valores.cpf && <Campo rotulo="CPF">{j.valores.cpf}</Campo>}
            </dl>
          )}
          <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-borda pt-3">
            <AcoesJogador j={j} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function JogadoresAdmin({ jogadores, termo }: { jogadores: LinhaJogador[]; termo: string }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form
          role="search"
          className="flex min-w-0 basis-full gap-2 sm:max-w-md sm:flex-1 sm:basis-auto"
        >
          <div className="relative min-w-0 flex-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secundario"
              aria-hidden
            />
            <Input
              name="q"
              type="search"
              defaultValue={termo}
              placeholder="Buscar por nome ou e-mail"
              aria-label="Buscar jogador"
              className="h-10 bg-white/70 pl-9"
            />
          </div>
          <Button type="submit" variant="outline" className="h-10">
            Buscar
          </Button>
        </form>
        <FormJogador jogadorId={null} />
      </div>

      {jogadores.length === 0 ? (
        <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
          {termo ? 'Nenhum jogador encontrado.' : 'Nenhum jogador cadastrado.'}
        </p>
      ) : (
        <>
          <CartoesJogadores jogadores={jogadores} />
          <div className="hidden rounded-md border border-borda bg-superficie lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Sexo</TableHead>
                  <TableHead className="text-right">Rating</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Nascimento</TableHead>
                  <TableHead>CPF</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Conta</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jogadores.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell className="font-medium whitespace-nowrap">
                      {j.valores.nome}
                    </TableCell>
                    <TableCell>{j.valores.sexo ? SEXO[j.valores.sexo] : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {j.valores.rating ?? '—'}
                    </TableCell>
                    <TableCell>{j.email || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">{j.nascimento || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {j.valores.cpf || '—'}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {j.valores.telefone || '—'}
                    </TableCell>
                    <TableCell>
                      {j.temConta ? <Badge variant="secondary">Tem conta</Badge> : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <AcoesJogador j={j} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      <p className="text-xs text-secundario">
        Mostrando até 50 jogadores, em ordem alfabética. Use a busca para encontrar os demais.
      </p>
    </div>
  );
}
