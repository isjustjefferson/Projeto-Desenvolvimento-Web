import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['PREDIAL_QA_WEB_URL']

if (baseURL) {
  const url = new URL(baseURL);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
    throw new Error('A suíte Playwright usa a aplicação descartável em loopback.');
  }
}

export default defineConfig({
  // Pasta raiz dos specs
  testDir: './tests',
  testMatch: '**/*.spec.ts',

  // Paralelismo por arquivo; dentro de cada arquivo, testes rodam em sequência
  fullyParallel: false,

  // Falha imediata em CI se `.only` for esquecido no código
  forbidOnly: !!process.env['CI'],

  // Nenhuma nova tentativa localmente; 2 no CI
  retries: process.env['CI'] ? 2 : 0,

  // 1 worker evita corrida entre login/sessões e mutações sequenciais no mesmo banco
  workers: 1,
  timeout: 60_000,
  outputDir: '../test-results/playwright/artefatos',

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: '../test-results/playwright/playwright.xml' }],
    ['json', { outputFile: '../test-results/playwright/playwright.json' }],
  ],

  use: {
    baseURL,

    trace: 'retain-on-failure',

    // Screenshot apenas em caso de falha
    screenshot: 'only-on-failure',

    // Vídeo apenas em modo CI
    video: process.env['CI'] ? 'retain-on-failure' : 'off',

    // Tempo máximo para cada ação (clique, fill, etc.)
    actionTimeout: 10_000,

    // Tempo máximo para navegação de página
    navigationTimeout: 15_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    // Projeto mobile para CT-UI-01
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      testMatch: '**/ui.spec.ts',
    },
  ],

});
