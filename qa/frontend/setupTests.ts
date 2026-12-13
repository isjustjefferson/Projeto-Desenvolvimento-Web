import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

expect.extend(matchers);

// Sem `globals: true` no Vitest, o auto-cleanup do Testing Library não é
// registrado — limpo o DOM explicitamente para não vazar entre testes.
afterEach(() => {
  cleanup();
});
