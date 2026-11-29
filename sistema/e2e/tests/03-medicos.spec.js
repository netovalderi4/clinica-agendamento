// UC-3 Gerenciar médicos e especialidades (Administrador)
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia } = require('./ajuda');

test.beforeEach(async ({ page }) => {
  await entrar(page, 'admin');
  await expect(page.getByRole('heading', { name: 'Médicos e especialidades' })).toBeVisible();
});

test('CT-20/CT-21 cadastrar médico criando uma especialidade nova no próprio formulário', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo médico' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo médico' });
  await modal.getByLabel('Nome').fill('Dr. Eduardo Reis');
  await modal.getByLabel('CRM').fill('88888-RN');
  await modal.getByLabel('Nova especialidade').fill('Neurologia');
  await modal.getByRole('button', { name: 'Adicionar' }).click();
  await expect(modal.getByLabel('Neurologia')).toBeChecked();
  await modal.getByLabel('Clínica Geral').check();
  await modal.getByRole('button', { name: 'Salvar médico' }).click();
  await expect(page.getByRole('status')).toContainText('Dr. Eduardo Reis cadastrado');
  const linha = page.getByRole('row', { name: /Dr. Eduardo Reis/ });
  await expect(linha).toContainText('Neurologia');
  await expect(linha).toContainText('Clínica Geral');
  await expect(page.locator('.lista-simples')).toContainText('Neurologia');
  await evidencia(page, 'CT-20-medico-cadastrado');
});

test('CT-23 E1: sem especialidade o cadastro não é concluído', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo médico' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo médico' });
  await modal.getByLabel('Nome').fill('Dr. Sem Especialidade');
  await modal.getByLabel('CRM').fill('99999-RN');
  await modal.getByRole('button', { name: 'Salvar médico' }).click();
  await expect(modal.getByRole('alert')).toContainText('Selecione ao menos uma especialidade.');
});

test('CT-24 E2: CRM e especialidade duplicados', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo médico' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo médico' });
  await modal.getByLabel('Nome').fill('Dr. Repetido');
  await modal.getByLabel('CRM').fill('12345-RN');
  await modal.getByLabel('Pediatria').check();
  await modal.getByRole('button', { name: 'Salvar médico' }).click();
  await expect(modal.getByRole('alert')).toContainText('Já existe um médico cadastrado com este CRM.');
  await modal.getByRole('button', { name: 'Cancelar' }).click();

  await page.getByLabel('Nome da especialidade').fill('pediatria');
  await page.locator('section.cartao').getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByRole('alert')).toContainText('Esta especialidade já está cadastrada.');
});

test('CT-25 editar médico e renomear especialidade', async ({ page }) => {
  await page.getByRole('row', { name: /Dr. Bruno Costa/ }).getByRole('button', { name: 'Editar' }).click();
  const modal = page.getByRole('dialog', { name: 'Editar médico' });
  await expect(modal.getByLabel('Pediatria')).toBeChecked();
  await modal.getByLabel('Clínica Geral').check();
  await modal.getByRole('button', { name: 'Salvar médico' }).click();
  await expect(page.getByRole('row', { name: /Dr. Bruno Costa/ })).toContainText('Clínica Geral');
  // desfaz, para não afetar os outros testes
  await page.getByRole('row', { name: /Dr. Bruno Costa/ }).getByRole('button', { name: 'Editar' }).click();
  await modal.getByLabel('Clínica Geral').uncheck();
  await modal.getByRole('button', { name: 'Salvar médico' }).click();
  await expect(page.getByRole('row', { name: /Dr. Bruno Costa/ })).not.toContainText('Clínica Geral');

  const item = page.locator('.lista-simples li', { hasText: 'Dermatologia' });
  await item.getByRole('button', { name: 'Renomear' }).click();
  await page.getByLabel('Nome da especialidade').fill('Dermatologia Clínica');
  await page.locator('section.cartao').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('.lista-simples')).toContainText('Dermatologia Clínica');
});

test('CT-22 A2: médico desativado não aparece no agendamento; reativar volta', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  const linha = page.getByRole('row', { name: /Dra. Carla Souza/ });
  await linha.getByRole('button', { name: 'Desativar' }).click();
  await expect(linha).toContainText('Inativo');
  await evidencia(page, 'CT-22-medico-desativado');

  await page.getByRole('button', { name: 'Sair' }).click();
  await entrar(page, 'recepcao');
  await menu(page, 'Agendar consulta');
  await expect(page.getByLabel('Médico').locator('option')).not.toContainText([/Carla/]);
  await expect(page.getByLabel('Médico').locator('option', { hasText: 'Dra. Ana Lima' })).toHaveCount(1);

  await page.getByRole('button', { name: 'Sair' }).click();
  await entrar(page, 'admin');
  await page.getByRole('row', { name: /Dra. Carla Souza/ }).getByRole('button', { name: 'Reativar' }).click();
  await expect(page.getByRole('row', { name: /Dra. Carla Souza/ })).toContainText('Ativo');
});
