// UC-2 Gerenciar pacientes (Recepcionista)
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia } = require('./ajuda');

test.beforeEach(async ({ page }) => {
  await entrar(page, 'recepcao');
  await menu(page, 'Pacientes');
  await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible();
});

test('CT-10 A2: cadastrar novo paciente com máscara de CPF e telefone', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo paciente' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo paciente' });
  await modal.getByLabel('Nome completo').fill('Helena Teste');
  await modal.getByLabel('CPF').fill('93541134780');
  await expect(modal.getByLabel('CPF')).toHaveValue('935.411.347-80');
  await modal.getByLabel('Telefone').fill('84988887777');
  await expect(modal.getByLabel('Telefone')).toHaveValue('(84) 98888-7777');
  await modal.getByLabel('Data de nascimento').fill('1995-04-10');
  await modal.getByRole('button', { name: 'Salvar paciente' }).click();
  await expect(page.getByRole('status')).toContainText('Paciente Helena Teste cadastrado');
  await expect(page.getByRole('row', { name: /Helena Teste/ })).toBeVisible();
  await evidencia(page, 'CT-10-paciente-cadastrado');
});

test('CT-11 FP: pesquisar por nome, CPF e telefone', async ({ page }) => {
  const busca = page.getByLabel('Pesquisar paciente');
  for (const termo of ['joão', '529.982', '99911-0001']) {
    await busca.fill(termo);
    await expect(page.getByRole('row', { name: /João da Silva/ })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(1);
  }
  await busca.fill('ninguém com este nome');
  await expect(page.getByText('Nenhum paciente encontrado.')).toBeVisible();
});

test('CT-12 A3: editar o telefone de um paciente', async ({ page }) => {
  await page.getByLabel('Pesquisar paciente').fill('Lucas');
  await page.getByRole('row', { name: /Lucas Fernandes/ }).getByRole('button', { name: 'Editar' }).click();
  const modal = page.getByRole('dialog', { name: 'Editar paciente' });
  await expect(modal.getByLabel('CPF')).toHaveValue('714.287.938-60');
  await modal.getByLabel('Telefone').fill('84912345678');
  await modal.getByRole('button', { name: 'Salvar paciente' }).click();
  await expect(page.getByRole('status')).toContainText('atualizado');
  await expect(page.getByRole('row', { name: /Lucas Fernandes/ })).toContainText('(84) 91234-5678');
});

test('CT-13/CT-14 E1: CPF inválido e CPF já cadastrado são informados e o cadastro não é concluído', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo paciente' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo paciente' });
  await modal.getByLabel('Nome completo').fill('Duplicado');
  await modal.getByLabel('CPF').fill('12345678900');
  await modal.getByLabel('Telefone').fill('84999990000');
  await modal.getByLabel('Data de nascimento').fill('1990-01-01');
  await modal.getByRole('button', { name: 'Salvar paciente' }).click();
  await expect(modal.getByRole('alert')).toContainText('CPF inválido.');

  await modal.getByLabel('CPF').fill('52998224725');
  await modal.getByRole('button', { name: 'Salvar paciente' }).click();
  await expect(modal.getByRole('alert')).toContainText('Já existe um paciente cadastrado com este CPF.');
  await evidencia(page, 'CT-14-cpf-duplicado');
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(modal).toBeHidden();
});

test('CT-15 histórico de consultas do paciente', async ({ page }) => {
  await page.getByLabel('Pesquisar paciente').fill('Maria Oliveira');
  await page.getByRole('row', { name: /Maria Oliveira/ }).getByRole('button', { name: 'Consultas' }).click();
  const modal = page.getByRole('dialog', { name: 'Consultas de Maria Oliveira' });
  await expect(modal).toContainText('Dra. Ana Lima');
  await expect(modal).toContainText('Confirmada');
});
