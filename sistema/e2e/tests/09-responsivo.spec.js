// RNF02 – interface responsiva (roda no projeto "celular", Pixel 7) e MS-2 – poucos passos
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia, DIA_SEED } = require('./ajuda');

async function semRolagemHorizontal(page) {
  const larguras = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(larguras[0], 'a página não pode rolar para os lados').toBeLessThanOrEqual(larguras[1]);
}

const TELAS = {
  recepcao: ['Agenda', 'Agendar consulta', 'Pacientes', 'Horários de atendimento'],
  admin: ['Médicos e especialidades', 'Horários de atendimento', 'Usuários', 'Relatórios'],
  ana: ['Agenda'],
};

for (const [quem, telas] of Object.entries(TELAS)) {
  test(`CT-RNF02 celular: telas de ${quem} cabem na tela e o menu abre como gaveta`, async ({ page }) => {
    await page.goto('/');
    await semRolagemHorizontal(page);
    await entrar(page, quem);
    await expect(page.locator('nav.lateral')).not.toBeInViewport();
    for (const tela of telas) {
      await menu(page, tela);
      await expect(page.locator('.topo-titulo')).toHaveText(tela);
      await page.waitForLoadState('networkidle');
      await semRolagemHorizontal(page);
      await evidencia(page, `RNF02-celular-${quem}-${tela.replace(/\s+/g, '-')}`);
    }
  });
}

test('CT-RNF02 celular: tabelas viram cartões com rótulos', async ({ page }) => {
  await entrar(page, 'recepcao');
  await menu(page, 'Pacientes');
  await expect(page.locator('thead')).toBeHidden();
  const cpf = page.locator('tbody tr').first().locator('td[data-rotulo="CPF"]');
  expect(await cpf.evaluate((el) => getComputedStyle(el, '::before').content)).toContain('CPF');
});

test('MS-2 localizar paciente e ver a agenda do médico em poucos passos', async ({ page }) => {
  await entrar(page, 'recepcao');
  // agenda de um médico em um dia: 2 ações (data + médico) a partir da tela inicial
  await page.getByLabel('Data', { exact: true }).fill(DIA_SEED);
  await page.getByLabel('Médico').selectOption({ label: 'Dra. Ana Lima' });
  await expect(page.locator('.consulta').first()).toBeVisible();
  // localizar paciente: 2 ações (menu + digitar)
  await menu(page, 'Pacientes');
  await page.getByLabel('Pesquisar paciente').fill('maria');
  await expect(page.locator('tbody tr', { hasText: 'Maria Oliveira' })).toBeVisible();
});
