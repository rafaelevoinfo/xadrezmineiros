'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { salvarTorneio } from '@/app/actions/torneio';
import { aoEnviar, Campo, CAMPO_INPUT, ErroFormulario } from '@/components/campos-jogador';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useAcao } from './usar-acao';

export type ValoresTorneio = {
  id: string;
  nome: string;
  descricao: string | null;
  local: string;
  inscricao: string | null;
  regulamento: string | null;
  tipo: 'SUICO' | 'PONTOS_CORRIDOS';
  qtdeRodadas: number;
  ritmo: string;
  /** Valor do `datetime-local` em horário de São Paulo ("2026-12-06T20:00"). */
  dataInicio: string;
  inscricoesAbertas: boolean;
  classificacaoPublica: boolean;
  limiteVagas: number | null;
  iniciado: boolean;
};

type Props = {
  valores?: ValoresTorneio;
  /** Para onde ir depois de salvar uma edição; sem destino, fica na página. */
  destino?: string;
};

/** Criação e edição do torneio. Depois do início, tipo, rodadas, ritmo e data ficam travados. */
export function FormTorneio({ valores, destino }: Props) {
  const router = useRouter();
  // `useAcao` trava o clique duplo; depois de criar, o botão segue travado até a navegação.
  const { pendente, executar } = useAcao();
  const [criado, setCriado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState<'SUICO' | 'PONTOS_CORRIDOS'>(valores?.tipo ?? 'SUICO');
  const [qtde, setQtde] = useState(String(valores?.qtdeRodadas ?? 5));
  const [abertas, setAbertas] = useState(valores?.inscricoesAbertas ?? true);
  const travado = valores?.iniciado === true;
  const suico = tipo === 'SUICO';

  function trocarTipo(v: string) {
    const novo = v === 'PONTOS_CORRIDOS' ? 'PONTOS_CORRIDOS' : 'SUICO';
    setTipo(novo);
    if (novo === 'PONTOS_CORRIDOS' && !['1', '2'].includes(qtde)) setQtde('1');
  }

  function enviar(form: FormData) {
    setErro(null);
    executar(() => salvarTorneio(valores?.id ?? null, form), {
      sucesso: valores ? 'Torneio salvo.' : 'Torneio criado. Agora inscreva os jogadores.',
      aoSucesso: ({ id }) => {
        if (!valores) {
          setCriado(true);
          router.push(`/admin/torneios/${id}?aba=jogadores`);
        } else if (destino) {
          router.push(destino);
        }
      },
      aoErro: (r) => {
        setErro(r.erro);
      },
    });
  }

  return (
    <form onSubmit={aoEnviar(enviar)} className="grid gap-4">
      <ErroFormulario mensagem={erro} />
      {travado && (
        <p className="rounded-md border border-borda bg-fundo px-3 py-2 text-sm text-secundario">
          O torneio já começou: tipo, rodadas, ritmo, data e limite de vagas não podem mais ser
          alterados.
        </p>
      )}
      <Campo id="nome" rotulo="Nome">
        <Input
          id="nome"
          name="nome"
          required
          maxLength={191}
          defaultValue={valores?.nome ?? ''}
          className={CAMPO_INPUT}
        />
      </Campo>
      <Campo id="descricao" rotulo="Descrição (opcional)">
        <Textarea
          id="descricao"
          name="descricao"
          rows={3}
          defaultValue={valores?.descricao ?? ''}
          className="bg-white/70"
        />
      </Campo>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Campo id="tipo" rotulo="Tipo">
          <Select name="tipo" value={tipo} onValueChange={trocarTipo} disabled={travado}>
            <SelectTrigger id="tipo" className={cn(CAMPO_INPUT, 'w-full')}>
              <SelectValue>{suico ? 'Suíço' : 'Pontos corridos'}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SUICO">Suíço</SelectItem>
              <SelectItem value="PONTOS_CORRIDOS">Pontos corridos</SelectItem>
            </SelectContent>
          </Select>
        </Campo>
        <Campo
          id="qtdeRodadas"
          rotulo={suico ? 'Rodadas' : 'Turnos (1 ou 2)'}
          dica={
            suico
              ? 'No máximo o número de inscritos menos 2.'
              : '1 turno: todos contra todos uma vez; 2 turnos: ida e volta.'
          }
        >
          <Input
            id="qtdeRodadas"
            name="qtdeRodadas"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={suico ? 15 : 2}
            step={1}
            value={qtde}
            onChange={(e) => setQtde(e.target.value)}
            disabled={travado}
            aria-describedby="qtdeRodadas-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="ritmo" rotulo="Ritmo" dica='Ex.: "10+0", "15+10", "3+2".'>
          <Input
            id="ritmo"
            name="ritmo"
            required
            maxLength={50}
            defaultValue={valores?.ritmo ?? ''}
            disabled={travado}
            aria-describedby="ritmo-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="limiteVagas" rotulo="Limite de vagas (opcional)" dica="Em branco: sem limite.">
          <Input
            id="limiteVagas"
            name="limiteVagas"
            type="number"
            inputMode="numeric"
            min={2}
            max={1000}
            step={1}
            defaultValue={valores?.limiteVagas ?? ''}
            disabled={travado}
            aria-describedby="limiteVagas-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="dataInicio" rotulo="Data e hora de início" dica="Horário de Brasília.">
          <Input
            id="dataInicio"
            name="dataInicio"
            type="datetime-local"
            required
            defaultValue={valores?.dataInicio ?? ''}
            disabled={travado}
            aria-describedby="dataInicio-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
        <Campo id="local" rotulo="Local" dica="Nome do lugar e endereço.">
          <Input
            id="local"
            name="local"
            required
            maxLength={255}
            defaultValue={valores?.local ?? ''}
            aria-describedby="local-dica"
            className={CAMPO_INPUT}
          />
        </Campo>
      </div>
      <Campo
        id="inscricao"
        rotulo="Como se inscrever (opcional)"
        dica="Taxa, forma de pagamento, prazo, contato… Aparece junto do botão de inscrição."
      >
        <Textarea
          id="inscricao"
          name="inscricao"
          rows={4}
          maxLength={10000}
          defaultValue={valores?.inscricao ?? ''}
          aria-describedby="inscricao-dica"
          className="bg-white/70"
        />
      </Campo>
      <Campo
        id="regulamento"
        rotulo="Regulamento (opcional, em Markdown)"
        dica="Use # para títulos, **negrito**, listas com - ou 1. Se preenchido, o jogador precisa marcar que leu o regulamento para se inscrever."
      >
        <Textarea
          id="regulamento"
          name="regulamento"
          rows={10}
          maxLength={60000}
          defaultValue={valores?.regulamento ?? ''}
          aria-describedby="regulamento-dica"
          className="bg-white/70 font-mono text-sm"
        />
      </Campo>
      <div className="flex items-center gap-3">
        <Switch
          id="inscricoesAbertas"
          name="inscricoesAbertas"
          checked={abertas}
          onCheckedChange={setAbertas}
        />
        <Label htmlFor="inscricoesAbertas">Inscrições abertas</Label>
      </div>
      <div className="flex items-start gap-3">
        <Switch
          id="classificacaoPublica"
          name="classificacaoPublica"
          defaultChecked={valores?.classificacaoPublica ?? false}
          aria-describedby="classificacaoPublica-dica"
          className="mt-0.5"
        />
        <div className="grid gap-1">
          <Label htmlFor="classificacaoPublica">
            Mostrar a classificação aos jogadores durante o torneio
          </Label>
          <p id="classificacaoPublica-dica" className="text-xs text-secundario">
            Desligado: só administradores veem a classificação até o torneio ser finalizado.
          </p>
        </div>
      </div>
      <Button
        type="submit"
        size="lg"
        className="mt-2 h-10 sm:w-fit sm:px-6"
        disabled={pendente || criado}
      >
        {pendente || criado ? 'Salvando…' : valores ? 'Salvar alterações' : 'Criar torneio'}
      </Button>
    </form>
  );
}
