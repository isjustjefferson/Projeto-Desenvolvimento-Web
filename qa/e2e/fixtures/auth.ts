import { expect, test as base, type Page } from '@playwright/test';

// Contas fictícias criadas pelo seed local no banco descartável da suíte.
export const USUARIOS = {
  condomino: {
    email: 'ana@predial.com',
    senha: '123456',
    nome: 'Ana Souza',
  },
  condomino2: {
    email: 'carlos@predial.com',
    senha: '123456',
    nome: 'Carlos Lima',
  },
  prestador: {
    email: 'joao@predial.com',
    senha: '123456',
    nome: 'João Eletricista',
  },
  prestador2: {
    email: 'marta@predial.com',
    senha: '123456',
    nome: 'Marta Encanadora',
  },
  sindico: {
    email: 'ricardo@predial.com',
    senha: '123456',
    nome: 'Ricardo Síndico',
  },
  admin: {
    email: 'tiago@predial.com',
    senha: '123456',
    nome: 'Tiago TI',
  },
} as const;

export type UsuarioKey = keyof typeof USUARIOS;

// ---------------------------------------------------------------------------
// Helper: faz login via UI e falha imediatamente com mensagem clara se o
// backend retornar erro de autenticação (evita ficar travado esperando URL).
// ---------------------------------------------------------------------------
export async function loginUI(
  page: Page,
  usuario: { email: string; senha: string },
): Promise<void> {
  await page.goto('/login');

  await page.locator('#login-email').fill(usuario.email);
  await page.locator('#login-senha').fill(usuario.senha);
  const [resposta] = await Promise.all([
    page.waitForResponse((r) =>
      new URL(r.url()).pathname === '/api/auth/login' && r.request().method() === 'POST',
    ),
    page.getByRole('button', { name: /^entrar$/i }).click(),
  ]);
  expect(resposta.status(), 'Login da conta fictícia').toBe(200);
  await expect(page).toHaveURL('/', { timeout: 15_000 });
}

export async function sairUI(page: Page): Promise<void> {
  const botaoSair = page.locator('button:visible', { hasText: /sair/i }).first();
  if (await botaoSair.isVisible().catch(() => false)) {
    await botaoSair.click();
    await page.waitForURL('/login', { timeout: 10_000 });
    return;
  }
  const resposta = await page.context().request.post('/api/auth/logout');
  expect(resposta.status()).toBe(204);
  await page.goto('/login');
}

// ---------------------------------------------------------------------------
// Fixtures tipadas que injetam usuários já logados em cada test
// ---------------------------------------------------------------------------
type AuthFixtures = {
  asCondomino: Page;
  asSindico: Page;
  asPrestador: Page;
  asAdmin: Page;
};

export const test = base.extend<AuthFixtures>({
  asCondomino: async ({ page }, use) => {
    await loginUI(page, USUARIOS.condomino);
    await use(page);
  },
  asSindico: async ({ page }, use) => {
    await loginUI(page, USUARIOS.sindico);
    await use(page);
  },
  asPrestador: async ({ page }, use) => {
    await loginUI(page, USUARIOS.prestador);
    await use(page);
  },
  asAdmin: async ({ page }, use) => {
    await loginUI(page, USUARIOS.admin);
    await use(page);
  },
});

export { expect };
