'use client';

import { useRouter } from 'next/navigation';
import { useRef, useTransition } from 'react';
import { toast } from 'sonner';
import { avisarErroInesperado } from '@/components/erro-inesperado';
import type { ResultadoAcao } from '@/lib/erros';

type Falha = Extract<ResultadoAcao<unknown>, { ok: false }>;

type Opcoes<T> = {
  /** Toast de sucesso. */
  sucesso?: string;
  aoSucesso?: (dados: T) => void;
  /** Trata um erro específico; devolva `true` para não mostrar o toast padrão. */
  aoErro?: (r: Falha) => boolean | void;
};

/**
 * Executa uma server action do admin numa transição: `pendente` desabilita o botão até a
 * resposta (evita envio duplo), erros viram toast em português e a página é atualizada.
 */
export function useAcao() {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  // Dois cliques no mesmo quadro chegam antes de o botão ficar desabilitado.
  const emCurso = useRef(false);

  function executar<T>(acao: () => Promise<ResultadoAcao<T>>, opcoes: Opcoes<T> = {}) {
    if (emCurso.current) return;
    emCurso.current = true;
    iniciar(async () => {
      let r: ResultadoAcao<T>;
      try {
        r = await acao();
      } catch (e) {
        avisarErroInesperado(e);
        return;
      } finally {
        emCurso.current = false;
      }
      if (r.ok) {
        if (opcoes.sucesso) toast.success(opcoes.sucesso);
        opcoes.aoSucesso?.(r.dados);
        return;
      }
      if (opcoes.aoErro?.(r) === true) return;
      toast.error(r.erro);
      router.refresh();
    });
  }

  return { pendente, executar };
}
