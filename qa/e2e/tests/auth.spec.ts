import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { USUARIOS, loginUI } from '../fixtures/auth';
import { LoginPage } from '../pages/LoginPage';

test('CT-AUTH-02: login com senha inválida exibe mensagem de erro', async ({ page }) => {
  const login = new LoginPage(page);
  await login.abrir();

  await login.login(USUARIOS.condomino.email, 'senha-errada-123');

  await expect(page).toHaveURL('/login');
  const erro = await login.aguardarErro();
  expect(erro).toBeTruthy();
});

test('CT-AUTH-04: redefine senha com token emitido pelo administrador', async ({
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
