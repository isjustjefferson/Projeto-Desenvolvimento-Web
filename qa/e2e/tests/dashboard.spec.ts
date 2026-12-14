import { test, expect } from '../fixtures/auth';
import { DashboardPage } from '../pages/DashboardPage';

test('CT-DASH-01: síndico vê cards de métricas e fila de triagem no dashboard', async ({
  asSindico: page,
}) => {
  const dash = new DashboardPage(page);
  await dash.aguardarCarregamento();

  await expect(page.getByText('Total de Chamados Abertos')).toBeVisible();
  await expect(page.getByText('Chamados Fechados / Concluídos')).toBeVisible();
  await expect(dash.secaoFilaTriagem).toBeVisible();

  const chamados = dash.secaoFilaTriagem.locator('a[href^="/chamados/"]');
  const filaVazia = dash.secaoFilaTriagem.getByText(/nenhum chamado aguardando aprovação/i);
  await expect(chamados.or(filaVazia).first()).toBeVisible();
});
