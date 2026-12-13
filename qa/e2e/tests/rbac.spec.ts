import { test, expect, USUARIOS } from '../fixtures/auth';
import { ChamadoDetalhePage } from '../pages/ChamadoDetalhePage';

test('CT-RBAC-02: condômino não visualiza chamado de outro condômino (404 / sem permissão)', async ({
  asCondomino: page,
}) => {
  // Chamado #2 pertence a Carlos Lima; o backend retorna 404 para ocultar existência
  const detalhe = new ChamadoDetalhePage(page);
  await detalhe.abrir(2);

  await expect(
    detalhe.mensagemNaoEncontrado.or(detalhe.mensagemSemPermissao),
  ).toBeVisible();
  await expect(page.getByText('Vazamento no banheiro')).toBeHidden();
});

test('CT-RBAC-06: síndico acessa os membros do condomínio em /usuarios', async ({
  asSindico: page,
}) => {
  await page.goto('/usuarios');
  await expect(page).toHaveURL('/usuarios');
  await expect(page.getByRole('heading', { name: /usuários e perfis/i })).toBeVisible();
  await expect(page.getByText(USUARIOS.condomino.nome, { exact: true })).toBeVisible();
  await expect(page.getByText(USUARIOS.admin.nome, { exact: true })).toHaveCount(0);
});
