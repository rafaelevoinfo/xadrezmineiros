import Link from 'next/link';
import {
  IconeLocal,
  IconePessoas,
  IconeRaio,
  IconeRelogio,
  IconeSeta,
  IconeTaca,
} from '@/components/icones';
import { partesData } from '@/lib/datas';
import type { TorneioResumo } from '@/lib/torneio/consultas';
import { cn } from '@/lib/utils';

export const TIPO: Record<TorneioResumo['tipo'], string> = {
  SUICO: 'Suíço',
  PONTOS_CORRIDOS: 'Pontos corridos',
};

export const STATUS: Record<TorneioResumo['status'], { rotulo: string; classe: string }> = {
  CRIADO: { rotulo: 'Em breve', classe: 'bg-[#e5f2e6] text-[#246240]' },
  EM_ANDAMENTO: { rotulo: 'Em andamento', classe: 'bg-[#fbecd2] text-[#7a4b0c]' },
  FINALIZADO: { rotulo: 'Finalizado', classe: 'bg-[#edf1e9] text-secundario' },
};

const PONTO: Record<TorneioResumo['status'], string> = {
  CRIADO: 'bg-[#328752]',
  EM_ANDAMENTO: 'bg-[#c68936]',
  FINALIZADO: 'bg-[#8a9a90]',
};

export function textoRodada(t: Pick<TorneioResumo, 'rodadaAtual' | 'totalRodadas'>): string {
  return t.totalRodadas
    ? `Rodada ${t.rodadaAtual} de ${t.totalRodadas}`
    : `Rodada ${t.rodadaAtual}`;
}

/** Selo arredondado de situação, com o pontinho colorido do modelo. */
export function SeloStatus({
  status,
  className,
}: {
  status: TorneioResumo['status'];
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-[7px] justify-self-start rounded-full px-[11px] py-1 text-xs leading-[1.4] font-bold',
        STATUS[status].classe,
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', PONTO[status])} />
      {STATUS[status].rotulo}
    </span>
  );
}

/** Bloco de calendário verde: dia grande em serifa e mês em dourado. */
export function BlocoData({ data, className }: { data: Date; className?: string }) {
  const p = partesData(data);
  return (
    <time
      dateTime={data.toISOString()}
      className={cn(
        'grid h-20 w-[66px] shrink-0 place-content-center gap-[5px] rounded-[13px] bg-verde-data text-center text-xs leading-none font-bold tracking-[2.2px] text-dourado min-[681px]:h-[99px] min-[681px]:w-[91px] min-[681px]:text-[13px]',
        className,
      )}
    >
      <strong className="pt-1.5 font-titulo text-[34px] leading-[.9] font-medium tracking-[-1px] text-[#fffaf0] min-[681px]:text-[43px]">
        {p.dia}
      </strong>
      {p.mes}
    </time>
  );
}

export function CartaoTorneio({ torneio: t }: { torneio: TorneioResumo }) {
  const p = partesData(t.dataInicio);
  const vagas =
    t.limiteVagas === null
      ? `${t.qtdeInscritos} ${t.qtdeInscritos === 1 ? 'inscrito' : 'inscritos'}`
      : `${t.qtdeInscritos} de ${t.limiteVagas} vagas`;
  return (
    <Link
      href={`/torneios/${t.id}`}
      className="group grid w-full grid-cols-[66px_1fr] items-start gap-3.5 rounded-[20px] border border-[#dcded5] bg-superficie p-[18px] text-left shadow-[0_4px_12px_#15271e04] transition-[box-shadow,transform,border-color] duration-300 ease-suave active:scale-[.992] min-[681px]:flex min-[681px]:items-center min-[681px]:gap-[18px] min-[801px]:p-6 min-[1051px]:gap-[26px] [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-[3px] [@media(hover:hover)_and_(pointer:fine)]:hover:border-[#acbfb0] [@media(hover:hover)_and_(pointer:fine)]:hover:shadow-[0_12px_35px_#263d3112]"
    >
      <BlocoData data={t.dataInicio} />
      <span className="contents min-[681px]:grid min-[681px]:gap-[7px]">
        <span className="col-start-2 row-start-1 flex flex-wrap items-center gap-2 min-[681px]:col-auto min-[681px]:row-auto">
          <SeloStatus status={t.status} className="text-[11px] min-[681px]:text-xs" />
          {t.status === 'EM_ANDAMENTO' && (
            <span className="text-xs font-bold text-destaque">{textoRodada(t)}</span>
          )}
        </span>
        <span className="col-start-2 row-start-1 mt-8 min-[681px]:col-auto min-[681px]:row-auto text-[19px] leading-[1.25] font-bold tracking-[-0.75px] break-words min-[681px]:mt-0 min-[681px]:text-[clamp(20px,1.75vw,28px)]">
          {t.nome}
        </span>
        <span className="col-span-full flex flex-wrap items-center gap-x-3.5 min-[681px]:col-auto gap-y-[9px] text-[13px] text-secundario min-[801px]:gap-[18px] min-[801px]:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <IconeRelogio className="size-[17px]" />
            {p.diaSemana}, {p.hora}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <IconeTaca className="size-[17px]" />
            {TIPO[t.tipo]}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <IconeRaio className="size-[17px]" />
            <span className="sr-only">Ritmo </span>
            {t.ritmo}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <IconePessoas className="size-[17px]" />
            {vagas}
          </span>
          {t.local && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <IconeLocal className="size-[17px]" />
              <span className="truncate">{t.local}</span>
            </span>
          )}
        </span>
      </span>
      <span className="col-span-full flex w-full items-center justify-between gap-3 border-t border-[#dce1d8] pt-3 text-sm font-bold text-destaque min-[681px]:ml-auto min-[681px]:w-auto min-[681px]:shrink-0 min-[681px]:border-0 min-[681px]:pt-0 min-[681px]:text-[15px]">
        <b className="min-[681px]:max-[1050px]:hidden">Ver detalhes</b>
        <span className="grid size-8 place-items-center rounded-full bg-[#edf1e9] transition-[background-color,color,transform] duration-300 ease-suave min-[681px]:size-11 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-[3px] [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-destaque [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-white">
          <IconeSeta className="size-[17px] min-[681px]:size-5" />
        </span>
      </span>
    </Link>
  );
}
