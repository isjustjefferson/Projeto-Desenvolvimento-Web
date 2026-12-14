import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeToggle } from '../../frontend/src/components/ThemeToggle';
import {
  TEMA_STORAGE_KEY,
  ThemeProvider,
} from '../../frontend/src/context/ThemeContext';

let preferirEscuro = false;

function configurarMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: preferirEscuro && query === '(prefers-color-scheme: dark)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

function renderTema() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  preferirEscuro = false;
  localStorage.clear();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = '';
  configurarMatchMedia();
});

describe('ThemeProvider', () => {
  it('usa a preferência escura do sistema quando não há tema salvo', () => {
    preferirEscuro = true;
    renderTema();

    expect(document.documentElement).toHaveClass('dark');
    expect(screen.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('usa o tema claro do sistema quando não há tema salvo', () => {
    renderTema();

    expect(document.documentElement).not.toHaveClass('dark');
    expect(screen.getByRole('button', { name: 'Tema escuro' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('respeita o tema salvo e alterna nos dois sentidos', async () => {
    localStorage.setItem(TEMA_STORAGE_KEY, 'light');
    preferirEscuro = true;
    renderTema();

    expect(document.documentElement).not.toHaveClass('dark');
    const botao = screen.getByRole('button', { name: 'Tema escuro' });
    expect(botao).toHaveAttribute('aria-pressed', 'false');

    const usuario = userEvent.setup();
    await usuario.click(botao);

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBe('dark');
    expect(botao).toHaveAttribute('aria-pressed', 'true');

    await usuario.click(botao);

    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBe('light');
    expect(botao).toHaveAttribute('aria-pressed', 'false');
  });

  it('restaura um tema escuro salvo sem depender do sistema', () => {
    localStorage.setItem(TEMA_STORAGE_KEY, 'dark');
    renderTema();

    expect(document.documentElement).toHaveClass('dark');
    expect(screen.getByRole('button', { name: 'Tema escuro' })).toBeInTheDocument();
  });
});
