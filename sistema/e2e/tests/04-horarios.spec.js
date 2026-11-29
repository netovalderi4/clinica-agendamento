// UC-4 Gerenciar horários de atendimento (Administrador e Recepcionista)
const { test, expect } = require('@playwright/test');
const { entrar, menu, evidencia, DIA_SEED } = require('./ajuda');

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const diaSeed = () => {
  const [a, m, d] = DIA_SEED.split('-').map(Number);
  return DIAS[new Date(a, m - 1, d).getDay()];
};

async function abrir(page, quem, medico) {
  await entrar(page, quem);
  await menu(page, 'Horários de atendimento');
  await page.getByLabel('Médico').selectOption({ label: medico });
}

async function novaFaixa(page, { dia, inicio, fim, duracao }) {
  await page.getByRole('button', { name: '+ Nova faixa' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Dia da semana').selectOption({ label: dia });
  await modal.getByLabel('Início').fill(inicio);
  await modal.getByLabel('Fim').fill(fim);
  await modal.getByLabel('Duração (min)').fill(String(duracao));
  await modal.getByRole('button', { name: 'Salvar faixa' }).click();
  return modal;
}

test('CT-30 FP: recepcionista cadastra faixa e ela aparece na semana', async ({ page }) => {
  await abrir(page, 'recepcao', 'Dr. Bruno Costa');
  await novaFaixa(page, { dia: 'Sábado', inicio: '08:00', fim: '12:00', duracao: 30 });
  await expect(page.getByRole('status')).toContainText('Faixa cadastrada');
  const sabado = page.locator('.dia', { has: page.getByRole('heading', { name: 'Sábado' }) });
  await expect(sabado).toContainText('08:00 – 12:00');
  await expect(sabado).toContainText('consultas de 30 min');
  await evidencia(page, 'CT-30-faixa-cadastrada');
});

test('CT-31/CT-32 E1: hora final menor e sobreposição são recusadas com mensagem', async ({ page }) => {
  await abrir(page, 'admin', 'Dra. Ana Lima');
  let modal = await novaFaixa(page, { dia: 'Segunda', inicio: '12:00', fim: '09:00', duracao: 30 });
  await expect(modal.getByRole('alert')).toContainText('A hora final deve ser maior que a hora inicial.');
  await modal.getByRole('button', { name: 'Cancelar' }).click();

  modal = await novaFaixa(page, { dia: 'Segunda', inicio: '11:00', fim: '14:00', duracao: 30 });
  await expect(modal.getByRole('alert')).toContainText('se sobrepõe a outra faixa do mesmo dia (08:00–12:00)');
  await evidencia(page, 'CT-32-faixa-sobreposta');
});

test('CT-33 A1: alterar uma faixa sem consultas', async ({ page }) => {
  await abrir(page, 'admin', 'Dr. Bruno Costa');
  const sexta = page.locator('.dia', { has: page.getByRole('heading', { name: 'Sexta' }) });
  await sexta.getByRole('button', { name: 'Alterar' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Fim').fill('18:00');
  await modal.getByRole('button', { name: 'Salvar faixa' }).click();
  await expect(sexta).toContainText('13:00 – 18:00');
});

test('CT-34 E2/RN06: faixa com consultas futuras não pode ser removida', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await abrir(page, 'admin', 'Dra. Ana Lima');
  const dia = page.locator('.dia', { has: page.getByRole('heading', { name: diaSeed() }) });
  await dia.getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByRole('alert')).toContainText('consulta(s) futura(s) nesta faixa');
  await expect(dia).toContainText('08:00 – 12:00');
  await evidencia(page, 'CT-34-remover-bloqueado');
});

test('CT-34b remover faixa sem consultas', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await abrir(page, 'admin', 'Dr. Bruno Costa');
  const sabado = page.locator('.dia', { has: page.getByRole('heading', { name: 'Sábado' }) });
  await sabado.getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByRole('status')).toContainText('Faixa removida');
  await expect(sabado).toContainText('Não atende');
});
