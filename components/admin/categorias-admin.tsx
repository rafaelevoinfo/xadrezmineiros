'use client';

import { PencilIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import {
  atualizarCategoriaAcao,
  criarCategoriaAcao,
  definirMembroCategoriaAcao,
  excluirCategoriaAcao,
} from '@/app/actions/categorias';
import { aoEnviar, Campo, CAMPO_INPUT, ErroFormulario } from '@/components/campos-jogador';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CategoriaAdmin } from '@/lib/torneio/consultas';
import { cn } from '@/lib/utils';
import { Confirmar } from './confirmar';
import { useAcao } from './usar-acao';

type Inscrito = { torneioJogadorId: string; nome: string };

/** Botão + diálogo para criar (`categoria` ausente) ou editar uma categoria. */
function FormCategoria({
  torneioId,
  categoria,
}: {
  torneioId: string;
  categoria?: CategoriaAdmin;
}) {
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { pendente, executar } = useAcao();
  const nova = !categoria;

  function enviar(form: FormData) {
    setErro(null);
    executar(
      () =>
        nova ? criarCategoriaAcao(torneioId, form) : atualizarCategoriaAcao(categoria.id, form),
      {
        sucesso: nova ? 'Categoria criada.' : 'Categoria atualizada.',
        aoSucesso: () => setAberto(false),
        aoErro: (r) => {
          setErro(r.erro);
          return true;
        },
      },
    );
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        if (pendente) return;
        setAberto(v);
        if (!v) setErro(null);
      }}
    >
      <DialogTrigger asChild>
        {nova ? (
          <Button>
            <PlusIcon aria-hidden /> Nova categoria
          </Button>
        ) : (
          <Button variant="outline" size="sm" aria-label={`Editar categoria ${categoria.nome}`}>
            <PencilIcon aria-hidden /> Editar
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-titulo text-lg">
            {nova ? 'Nova categoria' : 'Editar categoria'}
          </DialogTitle>
          <DialogDescription>
            Quem cumpre a regra entra sozinho. A idade é a completa no dia do torneio. Depois você
            pode incluir ou tirar jogadores à mão.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
          <Campo id="cat-nome" rotulo="Nome">
            <Input
              id="cat-nome"
              name="nome"
              required
              maxLength={60}
              placeholder="Ex.: Sub-12, Feminino"
              defaultValue={categoria?.nome ?? ''}
              className={CAMPO_INPUT}
            />
          </Campo>
          <div className="grid grid-cols-2 gap-4">
            <Campo id="cat-min" rotulo="Idade mínima">
              <Input
                id="cat-min"
                name="idadeMin"
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                step={1}
                placeholder="Sem mínimo"
                defaultValue={categoria?.idadeMin ?? ''}
                className={CAMPO_INPUT}
              />
            </Campo>
            <Campo id="cat-max" rotulo="Idade máxima">
              <Input
                id="cat-max"
                name="idadeMax"
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                step={1}
                placeholder="Sem máximo"
                defaultValue={categoria?.idadeMax ?? ''}
                className={CAMPO_INPUT}
              />
            </Campo>
          </div>
          <Campo id="cat-sexo" rotulo="Sexo">
            <Select name="sexo" defaultValue={categoria?.sexo ?? 'todos'}>
              <SelectTrigger id="cat-sexo" className={cn(CAMPO_INPUT, 'w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="F">Feminino</SelectItem>
                <SelectItem value="M">Masculino</SelectItem>
              </SelectContent>
            </Select>
          </Campo>
          <ErroFormulario mensagem={erro} />
          <Button type="submit" disabled={pendente}>
            {pendente ? 'Salvando…' : 'Salvar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Lista de inscritos com a caixa "participa" e a origem (regra ou ajuste manual). */
function MembrosCategoria({
  categoria,
  inscritos,
}: {
  categoria: CategoriaAdmin;
  inscritos: Inscrito[];
}) {
  const { pendente, executar } = useAcao();
  const membros = new Set(categoria.membros);
  const automaticos = new Set(categoria.automaticos);

  if (inscritos.length === 0) {
    return <p className="text-sm text-secundario">Nenhum jogador inscrito ainda.</p>;
  }
  return (
    <ul className="divide-y divide-borda rounded-md border border-borda">
      {inscritos.map((i) => {
        const membro = membros.has(i.torneioJogadorId);
        const auto = automaticos.has(i.torneioJogadorId);
        const origem =
          membro === auto
            ? membro
              ? 'pela regra'
              : null
            : membro
              ? 'incluído à mão'
              : 'tirado à mão';
        const idCaixa = `cat-${categoria.id}-${i.torneioJogadorId}`;
        return (
          <li key={i.torneioJogadorId} className="flex items-center gap-3 px-3 py-2 text-sm">
            <Checkbox
              id={idCaixa}
              checked={membro}
              disabled={pendente}
              aria-label={`${i.nome} na categoria ${categoria.nome}`}
              onCheckedChange={(v) =>
                executar(() =>
                  definirMembroCategoriaAcao(categoria.id, i.torneioJogadorId, v === true),
                )
              }
            />
            <label htmlFor={idCaixa} className="min-w-0 flex-1 break-words">
              {i.nome}
            </label>
            {origem && (
              <span
                className={cn(
                  'shrink-0 text-xs',
                  membro === auto ? 'text-secundario' : 'font-medium text-[#7a4b0c]',
                )}
              >
                {origem}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function CategoriasAdmin({
  torneioId,
  categorias,
  inscritos,
}: {
  torneioId: string;
  categorias: CategoriaAdmin[];
  inscritos: Inscrito[];
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm text-secundario">
          A classificação mostra a geral e uma por categoria (ex.: Sub-12, Juvenil, Feminino). Um
          jogador pode estar em mais de uma.
        </p>
        <FormCategoria torneioId={torneioId} />
      </div>
      {categorias.length === 0 ? (
        <p className="rounded-md border border-dashed border-borda bg-superficie px-4 py-6 text-center text-secundario">
          Nenhuma categoria. A classificação fica só com a geral.
        </p>
      ) : (
        <ul className="grid gap-3">
          {categorias.map((c) => (
            <li key={c.id} className="rounded-xl border border-borda bg-superficie p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-titulo text-lg break-words">{c.nome}</h3>
                  <p className="text-sm text-secundario">
                    {c.regra} ·{' '}
                    {c.membros.length === 1 ? '1 jogador' : `${c.membros.length} jogadores`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <FormCategoria torneioId={torneioId} categoria={c} />
                  <Confirmar
                    rotulo="Excluir"
                    variante="outline"
                    tamanho="sm"
                    titulo={`Excluir a categoria ${c.nome}?`}
                    descricao={<p>A classificação dessa categoria e os ajustes manuais somem.</p>}
                    rotuloConfirmar="Excluir"
                    rotuloPendente="Excluindo…"
                    destrutivo
                    sucesso="Categoria excluída."
                    acao={() => excluirCategoriaAcao(c.id)}
                  />
                </div>
              </div>
              <details className="mt-3">
                <summary className="text-sm font-semibold text-destaque">
                  Jogadores da categoria
                </summary>
                <div className="mt-2">
                  <MembrosCategoria categoria={c} inscritos={inscritos} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
