// UC-5 Agendar consulta (Recepcionista)
const { test, expect } = require('@playwright/test');
const { API, entrar, menu, tokenApi, proximaData, br, evidencia, DIA_SEED } = require('./ajuda');

test.beforeEach(async ({ page }) => {
  await entrar(page, 'recepcao');
  await menu(page, 'Agendar consulta');
});

async function escolherPaciente(page, busca, nome) {
  await page.getByLabel('Pesquisar paciente').fill(busca);
  await page.locator('.resultados').getByRole('button', { name: new RegExp(nome) }).click();
  await expect(page.locator('.selecionado-box')).toContainText(nome);
}

test('CT-40/CT-41 FP: agendar exibindo só horários livres; ocupados ficam desabilitados', async ({ page }) => {
  await escolherPaciente(page, 'Lucas', 'Lucas Fernandes');
  await page.getByLabel('Especialidade').selectOption({ label: 'Clínica Geral' });
  // especialidade filtra os médicos: Dr. Bruno (só Pediatria) não aparece
  const opcoes = page.getByLabel('Médico').locator('option');
  await expect(opcoes.filter({ hasText: 'Dra. Ana Lima' })).toHaveCount(1);
  await expect(opcoes.filter({ hasText: 'Dr. Bruno Costa' })).toHaveCount(0);
  await page.getByLabel('Médico').selectOption({ label: 'Dra. Ana Lima — CRM 12345-RN' });
  await page.getByLabel('Data', { exact: true }).fill(DIA_SEED);

  // 08:00, 08:30 e 10:00 estão ocupados pelas consultas do seed
  for (const ocupado of ['08:00', '08:30', '10:00']) {
    await expect(page.getByRole('button', { name: ocupado, exact: true })).toBeDisabled();
  }
  await expect(page.getByText('5 horário(s) livre(s).')).toBeVisible();
  await evidencia(page, 'CT-41-horarios-livres');

  await page.getByRole('button', { name: '09:00', exact: true }).click();
  await expect(page.locator('.barra-confirmar')).toContainText(`Lucas Fernandes · Dra. Ana Lima · ${br(DIA_SEED)} às 09:00`);
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.getByRole('heading', { name: 'Consulta agendada!' })).toBeVisible();
  await expect(page.locator('.confirmacao')).toContainText('Agendada');
  await evidencia(page, 'CT-40-consulta-agendada');

  // o horário passa a constar como ocupado
  await page.getByRole('button', { name: 'Novo agendamento' }).click();
  await escolherPaciente(page, 'João', 'João da Silva');
  await page.getByLabel('Médico').selectOption({ label: 'Dra. Ana Lima — CRM 12345-RN' });
  await page.getByLabel('Data', { exact: true }).fill(DIA_SEED);
  await expect(page.getByRole('button', { name: '09:00', exact: true })).toBeDisabled();
});

test('CT-42 A1 (extend UC-2): cadastrar paciente durante o agendamento e seguir com ele selecionado', async ({ page }) => {
  await page.getByLabel('Pesquisar paciente').fill('Otávio Novo');
  await expect(page.getByText('Nenhum paciente encontrado')).toBeVisible();
  await page.getByRole('button', { name: '+ Novo paciente' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo paciente' });
  await modal.getByLabel('Nome completo').fill('Otávio Novo');
  await modal.getByLabel('CPF').fill('46623916016');
  await modal.getByLabel('Telefone').fill('84955554444');
  await modal.getByLabel('Data de nascimento').fill('1988-08-08');
  await modal.getByRole('button', { name: 'Salvar paciente' }).click();
  await expect(modal).toBeHidden();
  await expect(page.locator('.selecionado-box')).toContainText('Otávio Novo');
  await evidencia(page, 'CT-42-paciente-no-agendamento');
});

test('CT-43 A2: escolher o médico primeiro limita as especialidades às dele', async ({ page }) => {
  await page.getByLabel('Médico').selectOption({ label: 'Dr. Bruno Costa — CRM 23456-RN' });
  await expect(page.getByLabel('Especialidade').locator('option')).toHaveText(['Selecione…', 'Pediatria']);
  await expect(page.getByLabel('Especialidade')).toHaveValue(/\d+/); // única especialidade já vem selecionada
  await page.getByRole('button', { name: 'Limpar médico' }).click();
  expect(await page.getByLabel('Especialidade').locator('option').count()).toBeGreaterThan(2);
});

test('CT-44 E1: horário ocupado por outra pessoa no mesmo instante → aviso e grade atualizada', async ({ page, request }) => {
  const data = proximaData([1, 3, 5], 8); // Dr. Bruno atende seg/qua/sex à tarde
  await escolherPaciente(page, 'Pedro', 'Pedro Santos');
  await page.getByLabel('Médico').selectOption({ label: 'Dr. Bruno Costa — CRM 23456-RN' });
  await page.getByLabel('Data', { exact: true }).fill(data);
  await page.getByRole('button', { name: '13:00', exact: true }).click();

  // outra recepcionista agenda o mesmo horário antes da confirmação
  const token = await tokenApi(request, 'recepcao');
  const r = await request.post(`${API}/consultas`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { paciente_id: 1, medico_id: 2, especialidade_id: 3, data, hora: '13:00' },
  });
  expect(r.status()).toBe(201);

  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.getByRole('alert')).toContainText('Este horário não está mais disponível. Escolha outro horário.');
  await expect(page.getByRole('button', { name: '13:00', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Confirmar agendamento' })).toBeDisabled();
  await evidencia(page, 'CT-44-horario-ocupado');
});

test('CT-46 RN03: dia sem atendimento e datas passadas não oferecem horários', async ({ page }) => {
  await page.getByLabel('Médico').selectOption({ label: 'Dr. Bruno Costa — CRM 23456-RN' });
  await page.getByLabel('Data', { exact: true }).fill(proximaData([0], 1)); // domingo
  await expect(page.getByText('O médico não atende neste dia da semana.')).toBeVisible();
  await expect(page.getByLabel('Data', { exact: true })).toHaveAttribute('min', /\d{4}-\d{2}-\d{2}/);
});
