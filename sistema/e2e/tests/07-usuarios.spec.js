// UC-7 Gerenciar usuários e perfis (Administrador)
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia } = require('./ajuda');

test.beforeEach(async ({ page }) => {
  await entrar(page, 'admin');
  await menu(page, 'Usuários');
});

async function novoUsuario(page, { perfil, medico, nome, login, senha }) {
  await page.getByRole('button', { name: '+ Novo usuário' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo usuário' });
  await modal.getByLabel('Perfil').selectOption({ label: perfil });
  if (medico) await modal.getByLabel('Médico vinculado').selectOption({ label: medico });
  if (nome) await modal.getByLabel('Nome').fill(nome);
  await modal.getByLabel('Login').fill(login);
  await modal.getByLabel('Senha inicial').fill(senha);
  await modal.getByRole('button', { name: 'Salvar usuário' }).click();
  return modal;
}

test('CT-60 FP: criar recepcionista, que já consegue entrar', async ({ page }) => {
  await novoUsuario(page, { perfil: 'Recepcionista', nome: 'Paula Recepção', login: 'paula', senha: 'paula123' });
  await expect(page.getByRole('status')).toContainText('Usuário paula criado');
  await expect(page.getByRole('row', { name: /Paula Recepção/ })).toContainText('Recepcionista');
  await evidencia(page, 'CT-60-usuario-criado');
  await entrar(page, ['paula', 'paula123']);
  await expect(page).toHaveURL(/\/agenda$/);
});

test('CT-61 A1: conta de médico pede o médico e só lista médicos sem conta', async ({ page }) => {
  await page.getByRole('button', { name: '+ Novo usuário' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo usuário' });
  await modal.getByLabel('Perfil').selectOption({ label: 'Médico' });
  const opcoes = modal.getByLabel('Médico vinculado').locator('option');
  await expect(opcoes.filter({ hasText: 'Dra. Carla Souza' })).toHaveCount(1);
  await expect(opcoes.filter({ hasText: /Dra. Ana Lima|Dr. Bruno Costa/ })).toHaveCount(0); // já têm conta
  await modal.getByLabel('Médico vinculado').selectOption({ label: 'Dra. Carla Souza — CRM 34567-RN' });
  await expect(modal.getByLabel('Nome')).toHaveValue('Dra. Carla Souza'); // nome sugerido
  await modal.getByLabel('Login').fill('carla.souza');
  await modal.getByLabel('Senha inicial').fill('medico123');
  await modal.getByRole('button', { name: 'Salvar usuário' }).click();
  await expect(page.getByRole('row', { name: /carla.souza/ })).toContainText('médico: Dra. Carla Souza');
  await entrar(page, ['carla.souza', 'medico123']);
  await expect(page.getByRole('heading', { name: 'Minha agenda' })).toBeVisible();
});

test('CT-62/CT-03 A2 + UC-1 E2: usuário desativado não entra; reativado volta a entrar', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await novoUsuario(page, { perfil: 'Recepcionista', nome: 'Temporária', login: 'temporaria', senha: 'temp1234' });
  await page.getByRole('row', { name: /temporaria/ }).getByRole('button', { name: 'Desativar' }).click();
  await expect(page.getByRole('row', { name: /temporaria/ })).toContainText('Inativo');

  await page.getByRole('button', { name: 'Sair' }).click();
  await page.getByLabel('Login').fill('temporaria');
  await page.getByLabel('Senha').fill('temp1234');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toContainText('Acesso bloqueado. Procure o administrador.');
  await evidencia(page, 'CT-03-usuario-bloqueado');

  await entrar(page, 'admin');
  await menu(page, 'Usuários');
  await page.getByRole('row', { name: /temporaria/ }).getByRole('button', { name: 'Reativar' }).click();
  await entrar(page, ['temporaria', 'temp1234']);
  await expect(page).toHaveURL(/\/agenda$/);
});

test('CT-63 E1: login já existente', async ({ page }) => {
  const modal = await novoUsuario(page, { perfil: 'Recepcionista', nome: 'Outra', login: 'recepcao', senha: 'outra123' });
  await expect(modal.getByRole('alert')).toContainText('Este login já está em uso.');
});

test('CT-66 o administrador não tem o botão de desativar a própria conta', async ({ page }) => {
  const eu = page.getByRole('row', { name: /Administrador da Clínica/ });
  await expect(eu.getByRole('button', { name: 'Desativar' })).toHaveCount(0);
});
