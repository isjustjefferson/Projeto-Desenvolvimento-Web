import type { ReactNode } from 'react';
import {
  XIcon,
} from './icones';

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-zinc-950/50 backdrop-blur-[2px] sm:items-center sm:p-4">
      {/* Conteúdo maior que a tela (ex.: formulário de despesa no celular) rola
          dentro do modal; o cabeçalho fica fixo para o "Fechar" seguir à mão. */}
      <div className="max-h-[92dvh] w-full max-w-lg animate-sheet-in overflow-y-auto overscroll-contain rounded-t-2xl border border-line bg-surface px-5 pb-5 shadow-pop sm:animate-pop-in sm:rounded-2xl">
        <div className="sticky top-0 z-10 -mx-5 mb-4 flex items-center justify-between bg-surface px-5 pb-2 pt-5">
          <h3 className="text-lg font-semibold text-ink-strong">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted transition hover:bg-surface-muted hover:text-ink"
            aria-label="Fechar"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
