// Funções auxiliares dos testes de interface.
const path = require('path');
const { expect } = require('@playwright/test');

const API = 'http://localhost:3101/api';

const USUARIOS = {
  admin: ['admin', 'admin123'],
  recepcao: ['recepcao', 'recepcao123'],
  ana: ['ana.lima', 'medico123'],
  bruno: ['bruno.costa', 'medico123'],
};

async function entrar(page, quem) {
  const [login, senha] = USUARIOS[quem] || quem;
  // começa sempre deslogado, mesmo que outro usuário esteja com a sessão aberta
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await page.getByLabel('Login').fill(login);
  await page.getByLabel('Senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('nav.lateral')).toBeAttached();
}

async function menu(page, nome) {
  const link = page.locator('nav.lateral').getByRole('link', { name: nome, exact: true });
  const botaoMenu = page.getByRole('button', { name: 'Abrir menu' });
  // no celular o menu é uma gaveta: abre antes de clicar
  if (await botaoMenu.isVisible()) {
    await botaoMenu.click();
    await expect(page.locator('nav.lateral')).toBeInViewport();
  }
  await link.click();
}

// Token da API para preparar cenários (ex.: ocupar um horário "ao mesmo tempo" que a tela)
async function tokenApi(request, quem) {
  const [login, senha] = USUARIOS[quem];
  const r = await request.post(`${API}/auth/login`, { data: { login, senha } });
  return (await r.json()).token;
}

function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Próxima data (a partir de "minimo" dias) cujo dia da semana está em "dias" (0 = domingo)
function proximaData(dias = [1, 2, 3, 4, 5], minimo = 1) {
  for (let i = minimo; ; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (dias.includes(d.getDay())) return iso(d);
  }
}

// Dia das consultas do seed (próximo dia útil a partir de amanhã)
const DIA_SEED = proximaData([1, 2, 3, 4, 5], 1);

function br(data) {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

async function evidencia(page, nome) {
  await page.screenshot({ path: path.join(__dirname, '..', 'evidencias', `${nome}.png`), fullPage: true });
}

module.exports = { API, entrar, menu, tokenApi, proximaData, DIA_SEED, br, evidencia, iso };
