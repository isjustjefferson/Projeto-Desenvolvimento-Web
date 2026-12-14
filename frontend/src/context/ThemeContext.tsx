import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';

export type Theme = 'light' | 'dark';

export const TEMA_STORAGE_KEY = 'predial.tema';

export function lerTemaSalvo(): Theme | null {
  try {
    const salvo = localStorage.getItem(TEMA_STORAGE_KEY);
    return salvo === 'light' || salvo === 'dark' ? salvo : null;
  } catch {
    return null;
  }
}

export function temaInicial(): Theme {
  const salvo = lerTemaSalvo();
  if (salvo) return salvo;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export function aplicarTema(tema: Theme): void {
  if (typeof document === 'undefined') return;
  const escuro = tema === 'dark';
  document.documentElement.classList.toggle('dark', escuro);
  document.documentElement.style.colorScheme = tema;
}

function persistirTema(tema: Theme): void {
  try {
    localStorage.setItem(TEMA_STORAGE_KEY, tema);
  } catch {
    return;
  }
}

interface ThemeContextValue {
  tema: Theme;
  definirTema: (tema: Theme) => void;
  alternarTema: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Theme>(temaInicial);

  useEffect(() => {
    aplicarTema(tema);
  }, [tema]);

  const definirTema = useCallback((novo: Theme) => {
    setTema(novo);
    persistirTema(novo);
  }, []);

  const alternarTema = useCallback(
    () => definirTema(tema === 'dark' ? 'light' : 'dark'),
    [definirTema, tema],
  );

  const valor = useMemo(
    () => ({ tema, definirTema, alternarTema }),
    [tema, definirTema, alternarTema],
  );

  return <ThemeContext.Provider value={valor}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const contexto = useContext(ThemeContext);
  if (!contexto) {
    throw new Error('useTheme precisa estar dentro de ThemeProvider.');
  }
  return contexto;
}
