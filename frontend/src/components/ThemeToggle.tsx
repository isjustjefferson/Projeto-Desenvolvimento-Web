import {
  MoonIcon,
  SunIcon,
} from './icones';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({ compacto = false }: { compacto?: boolean }) {
  const { tema, alternarTema } = useTheme();
  const escuro = tema === 'dark';
  const proximo = escuro ? 'claro' : 'escuro';

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label="Tema escuro"
      aria-pressed={escuro}
      title={`Ativar tema ${proximo}`}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-line bg-surface font-semibold text-muted transition hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
        compacto ? 'w-9' : 'px-3 text-xs'
      }`}
    >
      {escuro ? (
        <SunIcon className="h-4 w-4" aria-hidden="true" />
      ) : (
        <MoonIcon className="h-4 w-4" aria-hidden="true" />
      )}
      {!compacto && <span className="hidden sm:inline">Tema {proximo}</span>}
    </button>
  );
}
