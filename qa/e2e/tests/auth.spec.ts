/**
 * CT-AUTH-01 a CT-AUTH-05
 * Testes de autenticação: login, cadastro, recuperação de senha, proteção de rotas e redirecionamentos.
 */
import { test as baseTest } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { test, expect, USUARIOS, loginUI } from '../fixtures/auth';
import { LoginPage } from '../pages/LoginPage';

// ---------------------------------------------------------------------------
// CT-AUTH-01 — Login com credenciais válidas (todos os perfis do README.md)
// ---------------------------------------------------------------------------
const perfis = [
  { key: 'condomino', nome: USUARIOS.condomino.nome },
  { key: 'condomino2', nome: USUARIOS.condomino2.nome },
  { key: 'prestador', nome: USUARIOS.prestador.nome },
  { key: 'prestador2', nome: USUARIOS.prestador2.nome },
  { key: 'sindico', nome: USUARIOS.sindico.nome },
  { key: 'admin', nome: USUARIOS.admin.nome },
] as const;

for (const { key, nome } of perfis) {
  baseTest(
    `CT-AUTH-01 [${key}]: login com ${nome} redireciona para o dashboard`,
    async ({ page }) => {
      await loginUI(page, USUARIOS[key]);
      await expect(page).toHaveURL('/');
      await expect(
        page.getByRole('heading', { name: /dashboard geral/i }),
      ).toBeVisible();
      await expect(page.getByText(nome, { exact: false }).first()).toBeVisible();
    },
  );
}

// ---------------------------------------------------------------------------
// CT-AUTH-02 — Login com credenciais inválidas
// ---------------------------------------------------------------------------
baseTest('CT-AUTH-02: login com senha inválida exibe mensagem de erro', async ({ page }) => {
  const login = new LoginPage(page);
  await login.abrir();

  await login.login(USUARIOS.condomino.email, 'senha-errada-123');

  await expect(page).toHaveURL('/login');
  const erro = await login.aguardarErro();
  expect(erro).toBeTruthy();
});

baseTest('CT-AUTH-02 (e-mail inexistente): exibe mensagem de erro', async ({ page }) => {
  const login = new LoginPage(page);
  await login.abrir();

  await login.login('nao-existe@predial.com', '123456');

  await expect(page).toHaveURL('/login');
  const erro = await login.aguardarErro();
  expect(erro).toBeTruthy();
});

// ---------------------------------------------------------------------------
// CT-AUTH-03 — Cadastro de novo condômino e exclusão da própria conta
// ---------------------------------------------------------------------------
baseTest(
  'CT-AUTH-03: cadastro de novo condômino redireciona para o dashboard e permite exclusão',
  async ({ page }) => {
    const ts = randomUUID();
    const emailTemp = `playwright_${ts}@predial.com`;

    await page.goto('/register');
    await page.locator('#reg-nome').fill(`Teste Playwright ${ts}`);
    await page.locator('#reg-email').fill(emailTemp);
    await page.locator('#reg-unidade').fill('Bloco Teste, Ap 999');
    await page.locator('#reg-senha').fill('123456');
    await page.locator('#reg-confirmar').fill('123456');
    await page.getByRole('button', { name: /criar conta/i }).click();

    await expect(page).toHaveURL('/', { timeout: 15_000 });
    await expect(
      page.getByRole('heading', { name: /dashboard geral/i }),
    ).toBeVisible();

    // Limpeza: exclui a conta temporária pela própria UI ("Minha conta")
    await page.locator('button:visible', { hasText: /minha conta/i }).first().click();
    await page.getByRole('button', { name: /apagar conta/i }).click();
    await page.getByRole('button', { name: /apagar definitivamente/i }).click();
    await expect(page).toHaveURL('/login', { timeout: 10_000 });
  },
);

// ---------------------------------------------------------------------------
// CT-AUTH-04 — Redefinição com token de uso único emitido pela gestão
// ---------------------------------------------------------------------------
baseTest('CT-AUTH-04: redefine senha com token emitido pelo administrador', async ({
  page, request, playwright, baseURL,
}) => {
  const email = `redefinicao-${randomUUID()}@example.test`;
  const senhaInicial = randomUUID();
  const novaSenha = randomUUID();
  const cadastro = await request.post('/api/auth/register', {
    data: { nome: 'Conta fictícia de recuperação', email, senha: senhaInicial },
  });
  expect(cadastro.status()).toBe(201);
  const { usuario } = await cadastro.json() as { usuario: { id: number } };

  const gestao = await playwright.request.newContext({ baseURL });
  let token: string;
  try {
    const login = await gestao.post('/api/auth/login', {
      data: { email: USUARIOS.admin.email, senha: USUARIOS.admin.senha },
    });
    expect(login.status()).toBe(200);
    const emissao = await gestao.post(`/api/usuarios/${usuario.id}/token-reset`);
    expect(emissao.status()).toBe(201);
    ({ token } = await emissao.json() as { token: string });
    expect(typeof token).toBe('string');
    expect(token.length).toBeGreaterThan(0);
  } finally {
    await gestao.dispose();
  }

  await page.goto('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Redefinir senha' })).toBeVisible();
  await page.getByLabel('Token de recuperação').fill(token);
  await page.getByLabel('Nova senha', { exact: true }).fill(novaSenha);
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill(novaSenha);
  await page.getByRole('button', { name: /^redefinir senha$/i }).click();
  await expect(page).toHaveURL('/login');

  const senhaAnterior = await request.post('/api/auth/login', {
    data: { email, senha: senhaInicial },
  });
  expect(senhaAnterior.status()).toBe(401);
  await loginUI(page, { email, senha: novaSenha });

  const segundoUso = await request.post('/api/auth/redefinir-senha', {
    data: { token, novaSenha: randomUUID() },
  });
  expect(segundoUso.status()).toBe(400);
});

baseTest('CT-AUTH-04: recuperação automática não entrega token público', async ({ request }) => {
  const resposta = await request.post('/api/auth/forgot-password', {
    data: { email: USUARIOS.condomino.email },
  });
  expect(resposta.status()).toBe(503);
  expect((await resposta.json()).token).toBeUndefined();
});

// ---------------------------------------------------------------------------
// CT-AUTH-04 (rotas públicas) — Usuário autenticado é redirecionado
// ---------------------------------------------------------------------------
test('CT-AUTH-04: usuário autenticado é redirecionado ao tentar acessar /login', async ({
  asCondomino: page,
}) => {
  await page.goto('/login');
  await expect(page).toHaveURL('/');
});

test('CT-AUTH-04: usuário autenticado é redirecionado ao tentar acessar /register', async ({
  asCondomino: page,
}) => {
  await page.goto('/register');
  await expect(page).toHaveURL('/');
});

// ---------------------------------------------------------------------------
// CT-AUTH-05 — Rota protegida redireciona para login sem sessão
// ---------------------------------------------------------------------------
baseTest(
  'CT-AUTH-05: acesso a /chamados sem autenticação redireciona para /login',
  async ({ page }) => {
    await page.goto('/chamados');
    await expect(page).toHaveURL('/login');
  },
);

baseTest(
  'CT-AUTH-05: acesso a / sem autenticação redireciona para /login',
  async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/login');
  },
);
