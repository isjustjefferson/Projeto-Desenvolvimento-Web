import type { Page, Locator } from '@playwright/test';

/**
 * Page Object para o formulário de novo chamado (/chamados/novo).
 */
export class ChamadosPage {
  readonly page: Page;

  readonly campoTitulo: Locator;
  readonly campoCategoria: Locator;
  readonly campoBloco: Locator;
  readonly campoAndar: Locator;
  readonly campoLugar: Locator;
  readonly campoDescricao: Locator;
  readonly botaoAbrir: Locator;

  constructor(page: Page) {
    this.page = page;

    // Formulário
    this.campoTitulo = page.getByPlaceholder(/tomada sem energia/i);
    this.campoCategoria = page.locator('form select').first();
    this.campoBloco = page.getByPlaceholder(/bloco\/torre/i);
    this.campoAndar = page.getByPlaceholder(/^andar$/i);
    this.campoLugar = page.getByPlaceholder(/^lugar$/i);
    this.campoDescricao = page.getByPlaceholder(/descreva o que está acontecendo/i);
    this.botaoAbrir = page.getByRole('button', { name: /abrir chamado/i });
  }

  async abrirFormulario() {
    await this.page.goto('/chamados/novo');
    await this.campoTitulo.waitFor({ state: 'visible' });
  }

  async preencherFormulario(dados: {
    titulo: string;
    categoria?: string;
    bloco: string;
    andar?: string;
    lugar?: string;
    descricao: string;
  }) {
    await this.campoTitulo.fill(dados.titulo);
    if (dados.categoria) {
      await this.campoCategoria.selectOption({ label: dados.categoria });
    }
    await this.campoBloco.fill(dados.bloco);
    if (dados.andar) await this.campoAndar.fill(dados.andar);
    if (dados.lugar) await this.campoLugar.fill(dados.lugar);
    await this.campoDescricao.fill(dados.descricao);
  }

  async submeter(): Promise<number> {
    await this.botaoAbrir.click();
    await this.page.waitForURL(/\/chamados\/\d+/, { timeout: 15_000 });
    const match = this.page.url().match(/\/chamados\/(\d+)/);
    return Number(match?.[1]);
  }
}
