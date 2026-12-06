import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatarDataHora } from '@/lib/datas';
import type { TorneioResumo } from '@/lib/torneio/consultas';
import { cn } from '@/lib/utils';

export const TIPO: Record<TorneioResumo['tipo'], string> = {
  SUICO: 'Suíço',
  PONTOS_CORRIDOS: 'Pontos corridos',
};

export const STATUS: Record<TorneioResumo['status'], { rotulo: string; classe: string }> = {
  CRIADO: { rotulo: 'Em breve', classe: 'bg-destaque text-white' },
  EM_ANDAMENTO: { rotulo: 'Em andamento', classe: 'bg-sucesso text-white' },
  FINALIZADO: { rotulo: 'Finalizado', classe: 'bg-secundario text-white' },
};

export function textoRodada(t: TorneioResumo): string {
  return t.totalRodadas
    ? `Rodada ${t.rodadaAtual} de ${t.totalRodadas}`
    : `Rodada ${t.rodadaAtual}`;
}

export function CartaoTorneio({ torneio: t }: { torneio: TorneioResumo }) {
  const status = STATUS[t.status];
  return (
    <Link
      href={`/torneios/${t.id}`}
      className="group block rounded-md border border-borda bg-superficie p-4 shadow-xs transition-colors hover:border-destaque focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destaque"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={cn('rounded-sm', status.classe)}>{status.rotulo}</Badge>
        {t.status === 'EM_ANDAMENTO' && (
          <span className="text-xs font-semibold text-destaque">{textoRodada(t)}</span>
        )}
      </div>
      <h3 className="mt-2 font-titulo text-lg leading-snug break-words text-texto group-hover:text-destaque">
        {t.nome}
      </h3>
      <p className="mt-1 text-sm text-secundario">
        {TIPO[t.tipo]} · {t.ritmo} ·{' '}
        {t.qtdeInscritos === 1 ? '1 jogador' : `${t.qtdeInscritos} jogadores`}
      </p>
      <p className="mt-1 text-sm text-secundario">
        <span className="sr-only">Início: </span>
        <time dateTime={t.dataInicio.toISOString()}>{formatarDataHora(t.dataInicio)}</time>
      </p>
    </Link>
  );
}
