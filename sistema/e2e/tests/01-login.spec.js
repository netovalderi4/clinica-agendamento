// UC-1 Fazer login e RN01 (menus e rotas por perfil)
const { test, expect } = require('@playwright/test');
const { API, entrar, evidencia } = require('./ajuda');

test('CT-01 cada perfil entra na sua área e vê só o seu menu (RN01)', async ({ page }) => {
  const casos = [
    ['admin', '/medicos', ['Médicos e especialidades', 'Horários de atendimento', 'Usuários', 'Relatórios']],
    ['recepcao', '/agenda', ['Agenda', 'Agendar consulta', 'Pacientes', 'Horários de atendimento']],
    ['ana', '/agenda', ['Agenda']],
  ];
  for (const [quem, inicio, itens] of casos) {
    await entrar(page, quem);
    await expect(page).toHaveURL(new RegExp(`${inicio}$`));
    const links = page.locator('nav.lateral a');
    await expect(links).toHaveText(itens.map((i) => new RegExp(i)));
    await evidencia(page, `CT-01-menu-${quem}`);
    await page.getByRole('button', { name: 'Sair' }).click();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  }
});

test('CT-02 E1: credenciais inválidas mostram mensagem genérica e mantêm na tela de login', async ({ page }) => {
  await entrarErrado(page, 'recepcao', 'errada');
  await expect(page.getByRole('alert')).toContainText('Login ou senha inválidos.');
  await entrarErrado(page, 'naoexiste', 'qualquer');
  await expect(page.getByRole('alert')).toContainText('Login ou senha inválidos.');
  await evidencia(page, 'CT-02-login-invalido');
});

test('CT-04 A1: Sair volta ao login e o token antigo deixa de valer', async ({ page }) => {
  await entrar(page, 'recepcao');
  const token = await page.evaluate(() => localStorage.getItem('clinica.token'));
  expect(token).toBeTruthy();
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('clinica.token'))).toBeNull();
  const r = await page.request.get(`${API}/auth/eu`, { headers: { Authorization: `Bearer ${token}` } });
  expect(r.status()).toBe(401);
});

test('CT-05 rota de outro perfil digitada na barra de endereço não abre (RN01)', async ({ page }) => {
  await entrar(page, 'recepcao');
  for (const rota of ['/usuarios', '/medicos', '/relatorios']) {
    await page.goto(rota);
    await expect(page).toHaveURL(/\/agenda$/);
  }
  await entrar(page, 'ana');
  for (const rota of ['/pacientes', '/agendar', '/horarios']) {
    await page.goto(rota);
    await expect(page).toHaveURL(/\/agenda$/);
  }
});

test('CT-06 a sessão continua após recarregar a página', async ({ page }) => {
  await entrar(page, 'recepcao');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Agenda' })).toBeVisible();
  await expect(page.locator('.usuario-info')).toContainText('Maria Recepção');
});

async function entrarErrado(page, login, senha) {
  await page.goto('/');
  await page.getByLabel('Login').fill(login);
  await page.getByLabel('Senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
}
