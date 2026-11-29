// Testes de interface: sobem uma API e um front-end próprios (portas 3101 e 5174),
// ligados ao banco "clinica_e2e", recriado (com os dados fictícios) a cada execução. O banco de uso diário não é tocado.
const { defineConfig, devices } = require('@playwright/test');
const path = require('path');

const raiz = path.join(__dirname, '..');

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { outputFolder: 'relatorio', open: 'never' }]],
  outputDir: 'resultados',
  use: {
    baseURL: 'http://localhost:5174',
    channel: 'chrome',
    locale: 'pt-BR',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'computador', use: { viewport: { width: 1280, height: 800 } }, testIgnore: /responsivo/ },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /responsivo/ },
  ],
  webServer: [
    {
      command: 'node db/setup.js && node src/server.js',
      cwd: path.join(raiz, 'backend'),
      env: { PORT: '3101', DB_NAME: 'clinica_e2e' },
      url: 'http://localhost:3101/api/saude',
      reuseExistingServer: false,
    },
    {
      command: 'npx vite',
      cwd: path.join(raiz, 'frontend'),
      env: { WEB_PORT: '5174', API_URL: 'http://localhost:3101' },
      url: 'http://localhost:5174',
      reuseExistingServer: false,
    },
  ],
});
