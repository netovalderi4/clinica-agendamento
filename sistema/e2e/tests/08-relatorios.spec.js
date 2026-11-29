// UC-10 Emitir relatórios básicos (Administrador)
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia } = require('./ajuda');

test('CT-90 relatório por período, médico e situação, com totais coerentes', async ({ page }) => {
  await entrar(page, 'admin');
  await menu(page, 'Relatórios');
  await page.getByLabel('De').fill('2020-01-01');
  await page.getByLabel('Até').fill('2099-12-31');
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByText('Período de 01/01/2020 a 31/12/2099')).toBeVisible();

  const total = Number(await page.locator('.indicador', { hasText: 'Total' }).locator('strong').textContent());
  expect(total).toBeGreaterThan(0);
  await expect(page.locator('.tabela').last().locator('tbody tr')).toHaveCount(total);
  let soma = 0;
  for (const s of ['Agendada', 'Confirmada', 'Cancelada', 'Concluída']) {
    soma += Number(await page.locator('.indicador', { hasText: s }).locator('strong').textContent());
  }
  expect(soma).toBe(total);
  await evidencia(page, 'CT-90-relatorio');

  await page.getByLabel('Situação').selectOption({ label: 'Cancelada' });
  await gerarEsperando(page);
  const linhas = page.locator('.tabela').last().locator('tbody tr');
  await expect(linhas.first()).toContainText('Cancelada');
  for (const t of await linhas.allTextContents()) expect(t).toContain('Cancelada');

  await page.getByLabel('Situação').selectOption({ label: 'Todas' });
  await page.getByLabel('Médico').selectOption({ label: 'Dr. Bruno Costa' });
  await gerarEsperando(page);
  for (const t of await page.locator('.tabela').last().locator('tbody tr').allTextContents()) expect(t).toContain('Dr. Bruno Costa');
});

test('CT-92 período sem consultas e período invertido', async ({ page }) => {
  await entrar(page, 'admin');
  await menu(page, 'Relatórios');
  await page.getByLabel('De').fill('2001-01-01');
  await page.getByLabel('Até').fill('2001-01-31');
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByText('Nenhuma consulta no período e filtros escolhidos.')).toBeVisible();

  await page.getByLabel('De').fill('2026-12-31');
  await page.getByLabel('Até').fill('2026-01-01');
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByRole('alert')).toContainText('A data final deve ser igual ou posterior à inicial.');
});

// clica em "Gerar relatório" e espera a resposta da API antes de conferir a tabela
async function gerarEsperando(page) {
  await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/relatorios/consultas')),
    page.getByRole('button', { name: 'Gerar relatório' }).click(),
  ]);
}
