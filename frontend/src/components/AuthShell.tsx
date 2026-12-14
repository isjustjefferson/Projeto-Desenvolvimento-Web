import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  BuildingsIcon,
  CheckIcon,
} from './icones';
import { ThemeToggle } from './ThemeToggle';

const DESTAQUES = [
  'Abra um chamado pelo celular, com foto e local',
  'Triagem, orçamento e despesas no mesmo lugar',
  'Cada mudança fica registrada no histórico',
];

const FLUXO = ['Abertura', 'Triagem', 'Atendimento', 'Conclusão'];

function Marca() {
  return (
    <Link to="/login" className="flex items-center gap-2.5 rounded-lg">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
        <BuildingsIcon className="h-5 w-5" />
      </span>
      <span className="font-semibold tracking-tight text-ink-strong dark:text-white">
        Gestão Predial
      </span>
    </Link>
  );
}

// Tela dividida: apresentação à esquerda (só no desktop) e formulário à direita.
export function AuthShell({
  titulo,
  subtitulo,
  children,
}: {
  titulo: string;
  subtitulo: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden border-r border-line bg-[#f3f6fd] p-14 text-ink dark:border-r-0 dark:bg-[#0b0c11] dark:text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_60%_at_0%_0%,rgb(37_99_235/0.16),transparent_60%),radial-gradient(70%_50%_at_100%_100%,rgb(14_165_233/0.14),transparent_60%)] dark:bg-[radial-gradient(90%_60%_at_0%_0%,rgb(37_99_235/0.35),transparent_60%),radial-gradient(70%_50%_at_100%_100%,rgb(14_165_233/0.18),transparent_60%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(rgb(30_58_138)_1px,transparent_1px),linear-gradient(90deg,rgb(30_58_138)_1px,transparent_1px)] dark:[background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]"
        />
        <Marca />
        <div className="max-w-md animate-page-in">
          <p className="text-4xl font-semibold leading-tight tracking-tight">
            Gestão de chamados de manutenção condominial,{' '}
            <span className="bg-gradient-to-r from-brand-600 to-sky-600 dark:from-brand-300 dark:to-sky-300 bg-clip-text text-transparent">
              da abertura à conclusão.
            </span>
          </p>
          <ul className="mt-8 space-y-3 text-sm text-muted dark:text-white/75">
            {DESTAQUES.map((destaque) => (
              <li key={destaque} className="flex items-center gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-500/10 text-brand-600 dark:bg-white/10 dark:text-white/75">
                  <CheckIcon className="h-3 w-3" aria-hidden="true" />
                </span>
                {destaque}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex items-center gap-2 rounded-xl border border-line bg-white/70 p-4 text-xs text-muted dark:border-white/10 dark:bg-white/5 dark:text-white/70">
            {FLUXO.map((etapa, i) => (
              <span key={etapa} className="flex flex-1 items-center gap-2 last:flex-none">
                {etapa}
                {i < FLUXO.length - 1 && <span className="h-px flex-1 bg-line-strong dark:bg-white/20" />}
              </span>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted dark:text-white/40">Sistema de Manutenção Predial e Helpdesk</p>
      </aside>

      <main className="relative flex items-center justify-center p-6">
        <div className="absolute right-4 top-4">
          <ThemeToggle compacto />
        </div>
        <div className="w-full max-w-sm animate-page-in">
          <div className="mb-8 lg:hidden">
            <Marca />
          </div>
          <h2 className="page-title">{titulo}</h2>
          <p className="mb-6 mt-1 text-sm text-muted">{subtitulo}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
