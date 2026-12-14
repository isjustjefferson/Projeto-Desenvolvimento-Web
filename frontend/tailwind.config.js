/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Geist Variable"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(24 24 27 / 0.04)',
        pop: '0 12px 32px -8px rgb(24 24 27 / 0.18), 0 2px 6px rgb(24 24 27 / 0.06)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'pop-in': {
          from: { opacity: '0', transform: 'translateY(6px) scale(0.98)' },
          to: { opacity: '1', transform: 'none' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'none' },
        },
        'sheet-in': {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'none' },
        },
        'page-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'none' },
        },
      },
      // Sem fill-mode: ao terminar não sobra transform, que prenderia os
      // modais (position: fixed) dentro da página.
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        'pop-in': 'pop-in 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-left': 'slide-in-left 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        'sheet-in': 'sheet-in 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'page-in': 'page-in 220ms cubic-bezier(0.16, 1, 0.3, 1)',
      },
      colors: {
        canvas: 'rgb(var(--cor-canvas) / <alpha-value>)',
        surface: 'rgb(var(--cor-surface) / <alpha-value>)',
        'surface-muted': 'rgb(var(--cor-surface-muted) / <alpha-value>)',
        elevated: 'rgb(var(--cor-elevated) / <alpha-value>)',
        ink: 'rgb(var(--cor-ink) / <alpha-value>)',
        'ink-strong': 'rgb(var(--cor-ink-strong) / <alpha-value>)',
        muted: 'rgb(var(--cor-muted) / <alpha-value>)',
        subtle: 'rgb(var(--cor-subtle) / <alpha-value>)',
        line: 'rgb(var(--cor-line) / <alpha-value>)',
        'line-strong': 'rgb(var(--cor-line-strong) / <alpha-value>)',
        brand: {
          50: '#eef4ff',
          100: '#dbe7ff',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#2563eb',
          600: '#1d4ed8',
          700: '#1e40af',
          900: '#1e3a8a',
        },
      },
    },
  },
  plugins: [],
};
