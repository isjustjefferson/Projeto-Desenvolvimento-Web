/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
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
