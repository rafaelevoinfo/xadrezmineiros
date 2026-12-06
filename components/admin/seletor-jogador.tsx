'use client';

import { SearchIcon } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { buscarJogadoresAcao, type JogadorEncontrado } from '@/app/actions/torneio';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ResultadoAcao } from '@/lib/erros';

type Props = {
  /** Jogadores que já estão no torneio (não aparecem na lista). */
  inscritos?: string[];
  /** Busca alternativa (padrão: todos os jogadores). */
  buscar?: (termo: string) => Promise<ResultadoAcao<JogadorEncontrado[]>>;
  /** Texto quando a busca não devolve ninguém. */
  semResultado?: string;
  /** Ação de inscrever; `pendente` vem de quem chama. */
  aoEscolher: (jogador: JogadorEncontrado) => void;
  pendente: boolean;
  rotuloBotao: string;
};

/** Busca jogadores existentes por nome ou e-mail e devolve o escolhido. */
export function SeletorJogador({
  inscritos = [],
  buscar = buscarJogadoresAcao,
  semResultado = 'Nenhum jogador encontrado fora do torneio.',
  aoEscolher,
  pendente,
  rotuloBotao,
}: Props) {
  const [termo, setTermo] = useState('');
  /** Resultado com o termo a que ele se refere (um resultado antigo não vale para o termo novo). */
  const [resultado, setResultado] = useState<{ termo: string; dados: JogadorEncontrado[] } | null>(
    null,
  );
  const [erro, setErro] = useState<string | null>(null);
  const [buscando, iniciar] = useTransition();

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) return;
    let cancelado = false;
    const timer = setTimeout(() => {
      iniciar(async () => {
        try {
          const r = await buscar(t);
          if (cancelado) return;
          setErro(r.ok ? null : r.erro);
          setResultado(r.ok ? { termo: t, dados: r.dados } : null);
        } catch {
          if (!cancelado) setErro('Não foi possível buscar agora.');
        }
      });
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [termo, buscar]);

  const atual = termo.trim();
  const curto = atual.length < 2;
  const valido = !curto && resultado?.termo === atual;
  const lista = valido ? resultado.dados.filter((j) => !inscritos.includes(j.id)) : [];
  let status: string | null = null;
  if (erro) status = erro;
  else if (!curto && (buscando || !valido)) status = 'Buscando…';
  else if (valido && lista.length === 0) {
    status = semResultado;
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor="busca-jogador">Buscar jogador cadastrado</Label>
      <div className="relative">
        <SearchIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-secundario"
          aria-hidden
        />
        <Input
          id="busca-jogador"
          type="search"
          autoComplete="off"
          placeholder="Nome ou e-mail (mín. 2 letras)"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
          className="h-10 bg-white/70 pl-9"
        />
      </div>
      <p aria-live="polite" className="text-xs text-secundario empty:hidden">
        {status}
      </p>
      {lista.length > 0 && (
        <ul className="max-h-72 divide-y divide-borda overflow-y-auto rounded-md border border-borda bg-superficie">
          {lista.map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block font-medium break-words text-texto">{j.nome}</span>
                <span className="block truncate text-xs text-secundario">
                  {j.rating !== null ? `Rating ${j.rating}` : 'Sem rating'}
                  {j.email ? ` · ${j.email}` : ''}
                </span>
              </span>
              <Button size="sm" variant="outline" disabled={pendente} onClick={() => aoEscolher(j)}>
                {rotuloBotao}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
