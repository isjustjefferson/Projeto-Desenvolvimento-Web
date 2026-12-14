import { Link } from 'react-router-dom';
import {
  CompassIcon,
} from '../components/icones';
import { ThemeToggle } from '../components/ThemeToggle';

export function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas px-4 text-center">
      <div className="absolute right-4 top-4">
        <ThemeToggle compacto />
      </div>
      <span className="inline-flex rounded-2xl bg-brand-100 p-4 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
        <CompassIcon className="h-10 w-10" />
      </span>
      <p className="text-6xl font-bold text-ink-strong">404</p>
      <h1 className="text-xl font-semibold text-ink">
        Página não encontrada
      </h1>
      <p className="max-w-md text-sm text-muted">
        O endereço que você acessou não existe ou foi movido.
      </p>
      <Link to="/" className="btn-primary">
        Ir para o Dashboard
      </Link>
    </div>
  );
}
