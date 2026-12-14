import type { ReactNode } from 'react';
import type { Prioridade, Status } from '../types';
import {
  prioridadeColor,
  prioridadeLabel,
  statusColor,
  statusLabel,
} from '../helpers';

// Selo suave com ponto colorido; a cor vem de quem chama (ver helpers.ts).
export function Selo({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${cor}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <Selo cor={statusColor[status]}>{statusLabel[status]}</Selo>;
}

export function PrioridadeBadge({
  prioridade,
  sugestao,
}: {
  prioridade: Prioridade | null;
  sugestao?: Prioridade | null;
}) {
  const exibir = prioridade ?? sugestao;
  if (!exibir) {
    return (
      <Selo cor="ring-1 ring-inset bg-surface-muted text-muted ring-line">
        Sem prioridade
      </Selo>
    );
  }
  return <Selo cor={prioridadeColor[exibir]}>{prioridadeLabel[exibir]}</Selo>;
}
