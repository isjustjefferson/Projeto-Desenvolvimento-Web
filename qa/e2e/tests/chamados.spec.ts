import { test, expect } from '../fixtures/auth';
import { ChamadosPage } from '../pages/ChamadosPage';
import { ChamadoDetalhePage } from '../pages/ChamadoDetalhePage';

test('CT-CHAM-01: condômino abre chamado válido e visualiza sugestão automática e status inicial', async ({
  asCondomino: page,
}) => {
  const chamados = new ChamadosPage(page);
  await chamados.abrirFormulario();

  const titulo = `[E2E] Curto-circuito painel ${Date.now()}`;
  await chamados.preencherFormulario({
    titulo,
    categoria: 'Elétrica',
    bloco: 'Bloco A',
    andar: '2º andar',
    lugar: 'Corredor',
    descricao: 'Fumaça e cheiro de queimado no quadro elétrico do corredor.',
  });

  const chamadoId = await chamados.submeter();
  expect(chamadoId).toBeGreaterThan(0);

  const detalhe = new ChamadoDetalhePage(page);
  await expect(detalhe.tituloChamado).toHaveText(titulo);
  await expect(detalhe.statusBadge).toHaveText('Aguardando Aprovação');
  await expect(page.getByText(/sugestão automática/i)).toBeVisible();
});
