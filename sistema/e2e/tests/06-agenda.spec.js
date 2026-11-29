// UC-6 Consultar agenda, UC-8 Remarcar/cancelar, UC-9 Situação
const { test, expect } = require('@playwright/test');
const { entrar, evidencia, DIA_SEED, br } = require('./ajuda');

async function irPara(page, data) {
  await page.getByLabel('Data', { exact: true }).fill(data);
}

const cartao = (page, paciente) => page.locator('.consulta', { hasText: paciente });

test('CT-50/CT-51/CT-52 agenda do dia com horário, paciente, telefone e situação; filtro por médico', async ({ page }) => {
  await entrar(page, 'recepcao');
  await irPara(page, DIA_SEED);
  const joao = cartao(page, 'João da Silva');
  await expect(joao).toContainText('08:00');
  await expect(joao).toContainText('(84) 99911-0001');
  await expect(joao).toContainText('Agendada');
  await expect(page.locator('.consulta').first()).toContainText('08:00'); // ordenada por hora
  await evidencia(page, 'CT-50-agenda-recepcao');

  await page.getByLabel('Médico').selectOption({ label: 'Dr. Bruno Costa' });
  await expect(page.locator('.consulta', { hasText: 'Dra. Ana Lima' })).toHaveCount(0);
});

test('CT-53 E1: dia sem consultas mostra aviso', async ({ page }) => {
  await entrar(page, 'recepcao');
  await irPara(page, '2030-01-06');
  await expect(page.getByText('Não há consultas para os filtros selecionados.')).toBeVisible();
});

test('CT-54 RN08: médico vê só a própria agenda, sem filtro de médico nem remarcar/cancelar', async ({ page }) => {
  await entrar(page, 'bruno');
  await expect(page.getByRole('heading', { name: 'Minha agenda' })).toBeVisible();
  await expect(page.getByLabel('Médico')).toHaveCount(0);
  await irPara(page, DIA_SEED);
  await expect(page.locator('.consulta', { hasText: 'João da Silva' })).toHaveCount(0); // consulta da Dra. Ana
  await entrar(page, 'ana');
  await irPara(page, DIA_SEED);
  await expect(cartao(page, 'João da Silva')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remarcar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancelar' })).toHaveCount(0);
  await evidencia(page, 'CT-54-agenda-medico');
});

test('CT-80 UC-9: recepção confirma e médico conclui', async ({ page }) => {
  await entrar(page, 'recepcao');
  await irPara(page, DIA_SEED);
  await cartao(page, 'João da Silva').getByRole('button', { name: 'Confirmar' }).click();
  await expect(cartao(page, 'João da Silva')).toContainText('Confirmada');

  await page.getByRole('button', { name: 'Sair' }).click();
  await entrar(page, 'ana');
  await irPara(page, DIA_SEED);
  await cartao(page, 'João da Silva').getByRole('button', { name: 'Concluir' }).click();
  await expect(cartao(page, 'João da Silva')).toContainText('Concluída');
  await expect(cartao(page, 'João da Silva').getByRole('button')).toHaveCount(0); // situação final
  await evidencia(page, 'CT-80-consulta-concluida');
});

test('CT-70/CT-71 UC-8: remarcar mostra só horários livres e move a consulta', async ({ page }) => {
  await entrar(page, 'recepcao');
  await irPara(page, DIA_SEED);
  await cartao(page, 'Maria Oliveira').getByRole('button', { name: 'Remarcar' }).click();
  const modal = page.getByRole('dialog', { name: 'Remarcar consulta' });
  await expect(modal).toContainText(`atualmente em ${br(DIA_SEED)} às 08:30`);
  await expect(modal.getByRole('button', { name: '10:00', exact: true })).toBeDisabled(); // ocupado (Ana Beatriz)
  await expect(modal.getByRole('button', { name: '08:30', exact: true })).toBeEnabled(); // o próprio horário não conta
  await modal.getByRole('button', { name: '11:30', exact: true }).click();
  await modal.getByRole('button', { name: 'Confirmar remarcação' }).click();
  await expect(page.getByRole('status')).toContainText(`remarcada para ${br(DIA_SEED)} às 11:30`);
  await expect(cartao(page, 'Maria Oliveira')).toContainText('11:30');
  await expect(cartao(page, 'Maria Oliveira')).toContainText('Agendada');
  await evidencia(page, 'CT-70-remarcada');
});

test('CT-72 UC-8: cancelar pede confirmação, mantém o registro riscado e libera o horário', async ({ page }) => {
  await entrar(page, 'recepcao');
  await irPara(page, DIA_SEED);
  page.once('dialog', (d) => d.dismiss());
  await cartao(page, 'Ana Beatriz Rocha').getByRole('button', { name: 'Cancelar' }).click();
  await expect(cartao(page, 'Ana Beatriz Rocha')).toContainText('Agendada'); // desistiu

  page.once('dialog', (d) => {
    expect(d.message()).toContain('Cancelar a consulta de Ana Beatriz Rocha às 10:00?');
    d.accept();
  });
  await cartao(page, 'Ana Beatriz Rocha').getByRole('button', { name: 'Cancelar' }).click();
  await expect(cartao(page, 'Ana Beatriz Rocha')).toContainText('Cancelada');
  await expect(cartao(page, 'Ana Beatriz Rocha')).toHaveClass(/cancelada/);
  await evidencia(page, 'CT-72-cancelada');

  await page.getByRole('link', { name: '+ Agendar consulta' }).click();
  await page.getByLabel('Médico').selectOption({ label: 'Dra. Ana Lima — CRM 12345-RN' });
  await page.getByLabel('Data', { exact: true }).fill(DIA_SEED);
  await expect(page.getByRole('button', { name: '10:00', exact: true })).toBeEnabled();
});

test('CT-56 resposta atrasada de outro dia não sobrescreve a agenda escolhida (regressão)', async ({ page }) => {
  await entrar(page, 'recepcao');
  // atrasa de propósito a resposta da agenda de um dia sem consultas
  await page.route('**/api/consultas/agenda?data=2030-01-07*', async (rota) => {
    await new Promise((r) => setTimeout(r, 1500));
    await rota.continue();
  });
  await irPara(page, '2030-01-07');
  await irPara(page, DIA_SEED); // troca de dia antes de a resposta anterior chegar
  await page.waitForTimeout(2000);
  await expect(page.locator('.consulta').first()).toBeVisible();
});
