import {
  CheckIcon,
  XIcon,
} from './icones';
import type { Status } from '../types';

const ETAPAS = ['Abertura', 'Triagem', 'Atendimento', 'Conclusão'];

// Em que etapa cada status está; `parada` indica que o fluxo foi interrompido.
const POSICAO: Record<Status, { atual: number; parada?: boolean }> = {
  AGUARDANDO_APROVACAO: { atual: 1 },
  REVISADO: { atual: 2 },
  AGUARDANDO_ACEITE: { atual: 2 },
  RECUSADO_PELO_PRESTADOR: { atual: 2, parada: true },
  EM_ANDAMENTO: { atual: 2 },
  CONCLUIDO: { atual: ETAPAS.length },
  RECUSADO: { atual: 1, parada: true },
};

const MARCADOR = {
  feita: 'border-brand-600 bg-brand-600 text-white',
  atual: 'border-brand-500 bg-surface ring-4 ring-brand-500/15',
  parada: 'border-red-500 bg-red-500 text-white',
  pendente: 'border-line-strong bg-surface',
};

export function EtapaFluxo({ status }: { status: Status }) {
  const { atual, parada } = POSICAO[status];
  return (
    <ol aria-label="Etapas do chamado">
      {ETAPAS.map((etapa, i) => {
        const estado =
          i < atual
            ? 'feita'
            : i > atual
              ? 'pendente'
              : parada
                ? 'parada'
                : 'atual';
        return (
          <li
            key={etapa}
            data-estado={estado}
            aria-current={i === atual ? 'step' : undefined}
            className="relative flex items-center gap-3 pb-4 last:pb-0"
          >
            {i < ETAPAS.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute left-[9px] top-5 h-full w-0.5 ${
                  i < atual ? 'bg-brand-600' : 'bg-line'
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${MARCADOR[estado]}`}
            >
              {estado === 'feita' && <CheckIcon className="h-3 w-3" />}
              {estado === 'parada' && <XIcon className="h-3 w-3" />}
            </span>
            <p
              className={`text-sm ${
                estado === 'pendente'
                  ? 'text-muted'
                  : 'font-medium text-ink-strong'
              }`}
            >
              {etapa}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
