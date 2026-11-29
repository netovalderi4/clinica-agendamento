// Revisão geral (Fases B e D do plano): fluxos principal, alternativos e de exceção de cada caso de uso,
// matriz de permissões por perfil (RN01) e restrições do banco (DER / diagrama de classes).
// Cada teste traz o código do caso de teste (CT-xx) da matriz de verificação (RELATORIO_DE_TESTES.md, fora do Git).
process.env.DB_NAME = 'clinica_test';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { recriarBanco } = require('../db/setup');

let app, pool, config;
const tk = {};

function diaUtil(dias) {
  for (let i = dias; ; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() >= 1 && d.getDay() <= 5) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }
}
function ontem() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const api = () => request(app);
const h = (quem) => ({ Authorization: `Bearer ${tk[quem]}` });
const login = (l, s) => api().post('/api/auth/login').send({ login: l, senha: s });

const ANA = 1, BRUNO = 2, CARLA = 3;
const CLINICA_GERAL = 1, CARDIOLOGIA = 2, PEDIATRIA = 3, DERMATO = 4;
const JOAO = 1, MARIA = 2, PEDRO = 3;

before(async () => {
  await recriarBanco('clinica_test', { silencioso: true });
  app = require('../src/app');
  pool = require('../src/db').pool;
  config = require('../src/config');
  tk.admin = (await login('admin', 'admin123')).body.token;
  tk.recepcao = (await login('recepcao', 'recepcao123')).body.token;
  tk.ana = (await login('ana.lima', 'medico123')).body.token;
  tk.bruno = (await login('bruno.costa', 'medico123')).body.token;
});

after(() => pool.end());

// ---------------------------------------------------------------- UC-1
describe('UC-1 Fazer login', () => {
  test('CT-01 FP: login devolve token com o perfil e os dados do usuário (POS-1)', async () => {
    const r = await login('ana.lima', 'medico123');
    assert.equal(r.status, 200);
    const p = jwt.verify(r.body.token, config.jwtSecret);
    assert.equal(p.perfil, 'MEDICO');
    assert.equal(r.body.usuario.medico_id, ANA);
    const eu = await api().get('/api/auth/eu').set({ Authorization: `Bearer ${r.body.token}` });
    assert.equal(eu.body.login, 'ana.lima');
  });

  test('CT-02 E1: campos vazios e credenciais erradas', async () => {
    assert.equal((await api().post('/api/auth/login').send({})).status, 400);
    const r = await login('recepcao', 'x');
    assert.equal(r.status, 401);
    assert.match(r.body.erro, /Login ou senha inválidos/);
  });

  test('CT-03 E2: usuário desativado recebe "acesso bloqueado" e orientação', async () => {
    const u = await api()
      .post('/api/usuarios')
      .set(h('admin'))
      .send({ nome: 'Temp', login: 'temp', senha: 'temp123', perfil: 'RECEPCIONISTA' });
    await api().patch(`/api/usuarios/${u.body.id}/situacao`).set(h('admin')).send({ ativo: false });
    const r = await login('temp', 'temp123');
    assert.equal(r.status, 403);
    assert.match(r.body.erro, /bloqueado.*administrador/i);
  });

  test('CT-04 A1: Sair invalida o token no servidor', async () => {
    const t = (await login('recepcao', 'recepcao123')).body.token;
    const auth = { Authorization: `Bearer ${t}` };
    assert.equal((await api().get('/api/auth/eu').set(auth)).status, 200);
    assert.equal((await api().post('/api/auth/logout').set(auth)).status, 204);
    assert.equal((await api().get('/api/auth/eu').set(auth)).status, 401);
  });

  test('CT-07 token adulterado, expirado ou ausente é recusado', async () => {
    const falso = jwt.sign({ id: 1, perfil: 'ADMINISTRADOR' }, 'outra-chave');
    const expirado = jwt.sign({ id: 1, perfil: 'ADMINISTRADOR' }, config.jwtSecret, { expiresIn: -10 });
    for (const t of [falso, expirado, 'lixo']) {
      assert.equal((await api().get('/api/usuarios').set({ Authorization: `Bearer ${t}` })).status, 401);
    }
    assert.equal((await api().get('/api/usuarios')).status, 401);
  });

  test('CT-08 o perfil vale do banco: trocar o perfil muda as permissões na hora', async () => {
    const u = await api()
      .post('/api/usuarios')
      .set(h('admin'))
      .send({ nome: 'Troca', login: 'troca', senha: 'troca123', perfil: 'RECEPCIONISTA' });
    const t = (await login('troca', 'troca123')).body.token;
    const auth = { Authorization: `Bearer ${t}` };
    assert.equal((await api().get('/api/pacientes').set(auth)).status, 200);
    await api().put(`/api/usuarios/${u.body.id}`).set(h('admin')).send({ perfil: 'ADMINISTRADOR' });
    assert.equal((await api().get('/api/pacientes').set(auth)).status, 403);
    assert.equal((await api().get('/api/usuarios').set(auth)).status, 200);
  });
});

// ---------------------------------------------------------------- RN01 matriz de permissões
describe('RN01 Matriz de permissões por perfil', () => {
  const d = diaUtil(15);
  // [método, rota, perfis que podem]
  const MATRIZ = [
    ['get', '/api/usuarios', ['admin']],
    ['post', '/api/usuarios', ['admin']],
    ['get', '/api/pacientes', ['recepcao']],
    ['post', '/api/pacientes', ['recepcao']],
    ['get', '/api/especialidades', ['admin', 'recepcao', 'ana']],
    ['post', '/api/especialidades', ['admin']],
    ['get', '/api/medicos', ['admin', 'recepcao', 'ana']],
    ['post', '/api/medicos', ['admin']],
    ['patch', `/api/medicos/${CARLA}/situacao`, ['admin']],
    ['get', `/api/medicos/${ANA}/horarios-livres?data=${d}`, ['recepcao']],
    ['get', `/api/horarios?medico_id=${ANA}`, ['admin', 'recepcao']],
    ['post', '/api/horarios', ['admin', 'recepcao']],
    ['get', `/api/consultas/agenda?data=${d}`, ['recepcao', 'ana']],
    ['post', '/api/consultas', ['recepcao']],
    ['patch', '/api/consultas/1/remarcar', ['recepcao']],
    ['get', `/api/relatorios/consultas?inicio=${d}&fim=${d}`, ['admin']],
  ];
  for (const [metodo, rota, permitidos] of MATRIZ) {
    test(`CT-05 ${metodo.toUpperCase()} ${rota.split('?')[0]} → só ${permitidos.join(', ')}`, async () => {
      for (const quem of ['admin', 'recepcao', 'ana']) {
        const r = await api()[metodo](rota).set(h(quem)).send({});
        if (permitidos.includes(quem)) assert.notEqual(r.status, 403, `${quem} deveria poder`);
        else assert.equal(r.status, 403, `${quem} não deveria poder (recebeu ${r.status})`);
      }
    });
  }
});

// ---------------------------------------------------------------- UC-2
describe('UC-2 Gerenciar pacientes', () => {
  let id;
  test('CT-10 A2: cadastro grava os 4 dados da ED1 e normaliza o CPF', async () => {
    const r = await api()
      .post('/api/pacientes')
      .set(h('recepcao'))
      .send({ nome: '  Carla Nova  ', cpf: '935.411.347-80', telefone: '(84) 98888-1111', data_nascimento: '2000-02-29' });
    assert.equal(r.status, 201);
    assert.deepEqual(Object.keys(r.body).sort(), ['cpf', 'data_nascimento', 'id', 'nome', 'telefone']);
    assert.equal(r.body.nome, 'Carla Nova');
    assert.equal(r.body.cpf, '93541134780');
    assert.equal(r.body.data_nascimento, '2000-02-29');
    id = r.body.id;
  });

  test('CT-11 FP/A1: pesquisa por nome (sem diferenciar maiúsculas), CPF e telefone', async () => {
    const casos = { 'CARLA nova': true, '935.411': true, '98888-1111': true, 'inexistente xyz': false };
    for (const [busca, acha] of Object.entries(casos)) {
      const r = await api().get('/api/pacientes').query({ busca }).set(h('recepcao'));
      assert.equal(r.body.some((p) => p.id === id), acha, busca);
    }
    const todos = await api().get('/api/pacientes').set(h('recepcao'));
    assert.ok(todos.body.length >= 6);
  });

  test('CT-12 A3: atualizar dados do paciente', async () => {
    const r = await api()
      .put(`/api/pacientes/${id}`)
      .set(h('recepcao'))
      .send({ nome: 'Carla Nova', cpf: '93541134780', telefone: '(84) 97777-0000', data_nascimento: '2000-02-29' });
    assert.equal(r.status, 200);
    assert.equal(r.body.telefone, '(84) 97777-0000');
    assert.equal((await api().get(`/api/pacientes/${id}`).set(h('recepcao'))).body.telefone, '(84) 97777-0000');
  });

  test('CT-13 E1: cada campo obrigatório ausente ou inválido impede o cadastro', async () => {
    const base = { nome: 'X', cpf: '01234567890', telefone: '84999990000', data_nascimento: '1990-01-01' };
    const ruins = [
      { nome: '' },
      { cpf: '' },
      { telefone: '' },
      { data_nascimento: '' },
      { cpf: '11111111111' },
      { telefone: '1234' },
      { data_nascimento: '2999-01-01' },
      { data_nascimento: '1990-02-30' },
    ];
    for (const ruim of ruins) {
      const r = await api().post('/api/pacientes').set(h('recepcao')).send({ ...base, ...ruim });
      assert.equal(r.status, 400, JSON.stringify(ruim));
    }
  });

  test('CT-14 RN04: CPF repetido bloqueado no cadastro e na edição', async () => {
    const r = await api()
      .put(`/api/pacientes/${id}`)
      .set(h('recepcao'))
      .send({ nome: 'Carla Nova', cpf: '529.982.247-25', telefone: '84977770000', data_nascimento: '2000-02-29' });
    assert.equal(r.status, 409);
  });
});

// ---------------------------------------------------------------- UC-3
describe('UC-3 Gerenciar médicos e especialidades', () => {
  let novo;
  test('CT-20 FP: cadastrar médico com duas especialidades', async () => {
    const r = await api()
      .post('/api/medicos')
      .set(h('admin'))
      .send({ nome: 'Dr. Davi Melo', crm: '77777-rn', especialidades: [CARDIOLOGIA, DERMATO] });
    assert.equal(r.status, 201);
    assert.equal(r.body.crm, '77777-RN');
    assert.equal(r.body.ativo, true);
    assert.deepEqual(r.body.especialidades.map((e) => e.id).sort(), [CARDIOLOGIA, DERMATO]);
    novo = r.body.id;
  });

  test('CT-21 A1: nova especialidade fica disponível para seleção; renomear', async () => {
    const e = await api().post('/api/especialidades').set(h('admin')).send({ nome: 'Ortopedia' });
    assert.equal(e.status, 201);
    const m = await api()
      .put(`/api/medicos/${novo}`)
      .set(h('admin'))
      .send({ nome: 'Dr. Davi Melo', crm: '77777-RN', especialidades: [e.body.id] });
    assert.deepEqual(m.body.especialidades.map((x) => x.nome), ['Ortopedia']);
    const ren = await api().put(`/api/especialidades/${e.body.id}`).set(h('admin')).send({ nome: 'Ortopedia e Traumatologia' });
    assert.equal(ren.status, 200);
  });

  test('CT-22 A2: médico desativado some do agendamento e mantém o histórico', async () => {
    // a Dra. Carla atende terça e quinta: procura a próxima data válida para ela
    let dataCarla;
    for (let i = 15; ; i++) {
      dataCarla = diaUtil(i);
      const [a, mm, dd] = dataCarla.split('-').map(Number);
      if ([2, 4].includes(new Date(a, mm - 1, dd).getDay())) break;
    }
    const c2 = await api()
      .post('/api/consultas')
      .set(h('recepcao'))
      .send({ paciente_id: PEDRO, medico_id: CARLA, especialidade_id: DERMATO, data: dataCarla, hora: '08:00' });
    assert.equal(c2.status, 201);

    await api().patch(`/api/medicos/${CARLA}/situacao`).set(h('admin')).send({ ativo: false });
    const ativos = await api().get('/api/medicos').query({ ativos: 1 }).set(h('recepcao'));
    assert.ok(!ativos.body.some((m) => m.id === CARLA));
    const livres = await api().get(`/api/medicos/${CARLA}/horarios-livres`).query({ data: dataCarla }).set(h('recepcao'));
    assert.deepEqual(livres.body, []);
    const nova = await api()
      .post('/api/consultas')
      .set(h('recepcao'))
      .send({ paciente_id: JOAO, medico_id: CARLA, especialidade_id: DERMATO, data: dataCarla, hora: '08:30' });
    assert.equal(nova.status, 400);
    const hist = await api().get('/api/consultas').query({ paciente_id: PEDRO }).set(h('recepcao'));
    assert.ok(hist.body.some((x) => x.id === c2.body.id), 'histórico mantido');
    const fx = await api()
      .post('/api/horarios')
      .set(h('admin'))
      .send({ medico_id: CARLA, dia_semana: 6, hora_inicio: '08:00', hora_fim: '09:00', duracao_min: 30 });
    assert.equal(fx.status, 400, 'PRE-2 do UC-4: médico inativo não recebe faixa');

    await api().patch(`/api/medicos/${CARLA}/situacao`).set(h('admin')).send({ ativo: true });
    assert.equal((await api().patch(`/api/consultas/${c2.body.id}/situacao`).set(h('recepcao')).send({ situacao: 'CANCELADA' })).status, 200);
  });

  test('CT-23 E1: nome/CRM obrigatórios e especialidade inexistente', async () => {
    const casos = [
      { nome: '', crm: '1-RN', especialidades: [1] },
      { nome: 'X', crm: '', especialidades: [1] },
      { nome: 'X', crm: '1-RN', especialidades: [999] },
      { nome: 'X', crm: '1-RN' },
    ];
    for (const c of casos) assert.equal((await api().post('/api/medicos').set(h('admin')).send(c)).status, 400);
  });

  test('CT-24 E2: CRM duplicado também na edição', async () => {
    const r = await api()
      .put(`/api/medicos/${novo}`)
      .set(h('admin'))
      .send({ nome: 'Dr. Davi', crm: '12345-RN', especialidades: [CARDIOLOGIA] });
    assert.equal(r.status, 409);
  });
});

// ---------------------------------------------------------------- UC-4
describe('UC-4 Gerenciar horários de atendimento', () => {
  test('CT-30 FP/POS-1: faixa nova gera os horários de consulta conforme a duração', async () => {
    const f = await api()
      .post('/api/horarios')
      .set(h('recepcao'))
      .send({ medico_id: BRUNO, dia_semana: 2, hora_inicio: '07:00', hora_fim: '08:00', duracao_min: 15 });
    assert.equal(f.status, 201);
    let terca;
    for (let i = 8; ; i++) {
      terca = diaUtil(i);
      const [a, m, d] = terca.split('-').map(Number);
      if (new Date(a, m - 1, d).getDay() === 2) break;
    }
    const r = await api().get(`/api/medicos/${BRUNO}/horarios-livres`).query({ data: terca }).set(h('recepcao'));
    assert.deepEqual(r.body.map((x) => x.hora), ['07:00', '07:15', '07:30', '07:45']);
  });

  test('CT-31 E1: faixa inválida (fim = início, duração maior que a faixa, dia inválido)', async () => {
    const base = { medico_id: BRUNO, dia_semana: 6, hora_inicio: '08:00', hora_fim: '09:00', duracao_min: 30 };
    for (const ruim of [{ hora_fim: '08:00' }, { duracao_min: 90 }, { dia_semana: 7 }, { hora_inicio: '25:00' }]) {
      assert.equal((await api().post('/api/horarios').set(h('admin')).send({ ...base, ...ruim })).status, 400, JSON.stringify(ruim));
    }
  });

  test('CT-32 E1/RN07: sobreposição parcial, total e "encostada" (permitida)', async () => {
    const base = { medico_id: BRUNO, dia_semana: 1, duracao_min: 20 };
    const sobre1 = await api().post('/api/horarios').set(h('admin')).send({ ...base, hora_inicio: '16:00', hora_fim: '18:00' });
    const sobre2 = await api().post('/api/horarios').set(h('admin')).send({ ...base, hora_inicio: '12:00', hora_fim: '18:00' });
    const encostada = await api().post('/api/horarios').set(h('admin')).send({ ...base, hora_inicio: '17:00', hora_fim: '18:00' });
    assert.equal(sobre1.status, 409);
    assert.equal(sobre2.status, 409);
    assert.equal(encostada.status, 201);
    // outro médico no mesmo horário não é sobreposição
    const outro = await api().post('/api/horarios').set(h('admin')).send({ ...base, medico_id: CARLA, hora_inicio: '13:00', hora_fim: '14:00' });
    assert.equal(outro.status, 201);
  });

  test('CT-33/CT-35 A1/RN06: alterar faixa sem prejudicar consultas é permitido; prejudicando é bloqueado', async () => {
    const data = diaUtil(20);
    const [a, m, d] = data.split('-').map(Number);
    const dow = new Date(a, m - 1, d).getDay();
    const faixas = await api().get('/api/horarios').query({ medico_id: ANA }).set(h('admin'));
    const faixa = faixas.body.find((f) => f.dia_semana === dow);
    const c = await api()
      .post('/api/consultas')
      .set(h('recepcao'))
      .send({ paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data, hora: '11:30' });
    assert.equal(c.status, 201);

    const encolhe = await api().put(`/api/horarios/${faixa.id}`).set(h('admin')).send({ ...faixa, hora_fim: '11:00' });
    assert.equal(encolhe.status, 409, 'deixaria a consulta das 11:30 fora');
    const muda = await api().put(`/api/horarios/${faixa.id}`).set(h('admin')).send({ ...faixa, duracao_min: 20 });
    assert.equal(muda.status, 409, '11:30 não existe em grade de 20 min');
    const amplia = await api().put(`/api/horarios/${faixa.id}`).set(h('admin')).send({ ...faixa, hora_inicio: '07:00' });
    assert.equal(amplia.status, 200, 'ampliar mantém as consultas');
    await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('recepcao')).send({ situacao: 'CANCELADA' });
    const agora = await api().put(`/api/horarios/${faixa.id}`).set(h('admin')).send({ ...faixa, hora_fim: '11:00' });
    assert.equal(agora.status, 200, 'consulta cancelada não impede');
  });

  test('CT-34 E2/RN06: remover faixa só depois que as consultas futuras forem canceladas', async () => {
    const f = await api()
      .post('/api/horarios')
      .set(h('admin'))
      .send({ medico_id: BRUNO, dia_semana: 4, hora_inicio: '08:00', hora_fim: '09:00', duracao_min: 30 });
    let quinta;
    for (let i = 8; ; i++) {
      quinta = diaUtil(i);
      const [a, m, d] = quinta.split('-').map(Number);
      if (new Date(a, m - 1, d).getDay() === 4) break;
    }
    const c = await api()
      .post('/api/consultas')
      .set(h('recepcao'))
      .send({ paciente_id: PEDRO, medico_id: BRUNO, especialidade_id: PEDIATRIA, data: quinta, hora: '08:30' });
    assert.equal(c.status, 201);
    const del = await api().delete(`/api/horarios/${f.body.id}`).set(h('admin'));
    assert.equal(del.status, 409);
    assert.match(del.body.erro, /1 consulta/);
    await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('recepcao')).send({ situacao: 'CANCELADA' });
    assert.equal((await api().delete(`/api/horarios/${f.body.id}`).set(h('admin'))).status, 204);
  });

  test('CT-36 RN01: médico não gerencia horários', async () => {
    assert.equal((await api().get('/api/horarios').query({ medico_id: ANA }).set(h('ana'))).status, 403);
  });
});

// ---------------------------------------------------------------- UC-5
describe('UC-5 Agendar consulta', () => {
  test('CT-41 horários ocupados e passados aparecem como indisponíveis', async () => {
    const passado = await api().get(`/api/medicos/${ANA}/horarios-livres`).query({ data: ontem() }).set(h('recepcao'));
    assert.ok(passado.body.every((x) => !x.livre && x.passado), 'datas passadas: nenhum horário livre');
    const d = diaUtil(25);
    await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: PEDRO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '10:30' });
    const futuro = await api().get(`/api/medicos/${ANA}/horarios-livres`).query({ data: d }).set(h('recepcao'));
    assert.equal(futuro.body.find((x) => x.hora === '10:30').livre, false);
    assert.equal(futuro.body.find((x) => x.hora === '10:00').livre, true);
  });

  test('CT-43 A2: médico escolhido primeiro informa as próprias especialidades', async () => {
    const r = await api().get(`/api/medicos/${ANA}`).set(h('recepcao'));
    assert.deepEqual(r.body.especialidades.map((e) => e.nome).sort(), ['Cardiologia', 'Clínica Geral']);
    const filtro = await api().get('/api/medicos').query({ ativos: 1, especialidade_id: PEDIATRIA }).set(h('recepcao'));
    assert.deepEqual(filtro.body.map((m) => m.id), [BRUNO]);
  });

  test('CT-4A paciente/médico inexistentes e dados malformados', async () => {
    const d = diaUtil(15);
    const base = { paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '08:00' };
    for (const ruim of [{ paciente_id: 999 }, { medico_id: 999 }, { data: '30/11/2026' }, { hora: '8h' }, { paciente_id: 'abc' }]) {
      const r = await api().post('/api/consultas').set(h('recepcao')).send({ ...base, ...ruim });
      assert.ok([400].includes(r.status), `${JSON.stringify(ruim)} → ${r.status}`);
    }
  });

  test('CT-49 ED1: consulta guarda paciente, médico, especialidade, data, hora e quem registrou', async () => {
    const d = diaUtil(25);
    const r = await api()
      .post('/api/consultas')
      .set(h('recepcao'))
      .send({ paciente_id: MARIA, medico_id: ANA, especialidade_id: CARDIOLOGIA, data: d, hora: '09:30', observacao: 'Retorno' });
    const row = (await pool.query('SELECT * FROM consulta WHERE id = $1', [r.body.id])).rows[0];
    assert.equal(row.paciente_id, MARIA);
    assert.equal(row.medico_id, ANA);
    assert.equal(row.especialidade_id, CARDIOLOGIA);
    assert.equal(row.data, d);
    assert.equal(row.hora, '09:30:00');
    assert.equal(row.registrada_por, 2);
    assert.equal(row.situacao, 'AGENDADA');
    assert.equal(row.observacao, 'Retorno');
  });
});

// ---------------------------------------------------------------- UC-6
describe('UC-6 Consultar agenda', () => {
  test('CT-52 a agenda traz horário, paciente, telefone e situação, ordenada por hora', async () => {
    const d = diaUtil(25);
    await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '08:00' });
    const r = await api().get('/api/consultas/agenda').query({ data: d }).set(h('recepcao'));
    for (const c of r.body) for (const k of ['hora', 'paciente_nome', 'paciente_telefone', 'situacao']) assert.ok(c[k], k);
    const horas = r.body.map((c) => c.hora);
    assert.deepEqual(horas, [...horas].sort());
  });

  test('CT-53 E1: dia sem consultas devolve lista vazia', async () => {
    const r = await api().get('/api/consultas/agenda').query({ data: '2030-01-06' }).set(h('recepcao'));
    assert.deepEqual(r.body, []);
  });

  test('CT-55 conta de médico sem vínculo recebe mensagem clara', async () => {
    await pool.query(
      "INSERT INTO usuario (nome, login, senha_hash, perfil) VALUES ('Sem vínculo', 'semvinculo', $1, 'MEDICO')",
      [require('bcryptjs').hashSync('medico123', 4)]
    );
    const t = (await login('semvinculo', 'medico123')).body.token;
    const r = await api().get('/api/consultas/agenda').query({ data: diaUtil(1) }).set({ Authorization: `Bearer ${t}` });
    assert.equal(r.status, 403);
    assert.match(r.body.erro, /não está vinculada/);
  });
});

// ---------------------------------------------------------------- UC-7
describe('UC-7 Gerenciar usuários e perfis', () => {
  test('CT-63 E1: obrigatórios, perfil inválido e senha curta', async () => {
    const base = { nome: 'N', login: 'novo1', senha: 'senha123', perfil: 'RECEPCIONISTA' };
    for (const ruim of [{ nome: '' }, { login: '' }, { senha: '' }, { perfil: 'PACIENTE' }, { senha: '123' }]) {
      assert.equal((await api().post('/api/usuarios').set(h('admin')).send({ ...base, ...ruim })).status, 400, JSON.stringify(ruim));
    }
  });

  test('CT-61 A1: médico com conta não pode receber outra conta', async () => {
    const r = await api()
      .post('/api/usuarios')
      .set(h('admin'))
      .send({ nome: 'Ana 2', login: 'ana2', senha: 'medico123', perfil: 'MEDICO', medico_id: ANA });
    assert.equal(r.status, 409);
  });

  test('CT-64 RN10: não existe exclusão de usuário', async () => {
    assert.equal((await api().delete('/api/usuarios/2').set(h('admin'))).status, 404);
    assert.equal((await pool.query('SELECT COUNT(*)::int n FROM usuario WHERE id = 2')).rows[0].n, 1);
  });

  test('CT-65 editar usuário: nome, login e nova senha', async () => {
    const u = await api().post('/api/usuarios').set(h('admin')).send({ nome: 'Ed', login: 'ed', senha: 'ed12345', perfil: 'RECEPCIONISTA' });
    const r = await api().put(`/api/usuarios/${u.body.id}`).set(h('admin')).send({ nome: 'Eduarda', login: 'eduarda', senha: 'nova1234' });
    assert.equal(r.body.login, 'eduarda');
    assert.equal((await login('eduarda', 'nova1234')).status, 200);
    assert.equal((await login('eduarda', 'ed12345')).status, 401);
    const dup = await api().put(`/api/usuarios/${u.body.id}`).set(h('admin')).send({ login: 'admin' });
    assert.equal(dup.status, 409);
  });

  test('CT-66 administrador não pode se desativar nem tirar o próprio perfil', async () => {
    assert.equal((await api().patch('/api/usuarios/1/situacao').set(h('admin')).send({ ativo: false })).status, 400);
    assert.equal((await api().put('/api/usuarios/1').set(h('admin')).send({ perfil: 'RECEPCIONISTA' })).status, 400);
  });

  test('CT-67 trocar a conta de médico para outro perfil desfaz o vínculo', async () => {
    const u = await api()
      .post('/api/usuarios')
      .set(h('admin'))
      .send({ nome: 'Dra. Carla', login: 'carla', senha: 'medico123', perfil: 'MEDICO', medico_id: CARLA });
    assert.equal(u.body.medico_id, CARLA);
    const r = await api().put(`/api/usuarios/${u.body.id}`).set(h('admin')).send({ perfil: 'RECEPCIONISTA' });
    assert.equal(r.body.medico_id, null);
    const m = await api().get(`/api/medicos/${CARLA}`).set(h('admin'));
    assert.equal(m.body.usuario_id, null);
  });
});

// ---------------------------------------------------------------- UC-8 / UC-9
describe('UC-8 Remarcar ou cancelar / UC-9 Situação', () => {
  test('CT-73 remarcar para o passado, fora da faixa e consulta cancelada/concluída', async () => {
    const d = diaUtil(30);
    const c = await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: PEDRO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '10:00' });
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/remarcar`).set(h('recepcao')).send({ data: ontem(), hora: '10:00' })).status, 400);
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/remarcar`).set(h('recepcao')).send({ data: d, hora: '14:00' })).status, 400);
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/remarcar`).set(h('recepcao')).send({ data: d, hora: '10:00' })).status, 400, 'mesmo horário');
    await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('recepcao')).send({ situacao: 'CANCELADA' });
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/remarcar`).set(h('recepcao')).send({ data: d, hora: '10:30' })).status, 400);
  });

  test('CT-74 remarcar consulta confirmada volta para Agendada e libera o horário antigo', async () => {
    const d = diaUtil(30);
    const c = await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '11:00' });
    await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('recepcao')).send({ situacao: 'CONFIRMADA' });
    const r = await api().patch(`/api/consultas/${c.body.id}/remarcar`).set(h('recepcao')).send({ data: d, hora: '11:30' });
    assert.equal(r.body.situacao, 'AGENDADA');
    const livres = await api().get(`/api/medicos/${ANA}/horarios-livres`).query({ data: d }).set(h('recepcao'));
    assert.equal(livres.body.find((x) => x.hora === '11:00').livre, true);
    assert.equal(livres.body.find((x) => x.hora === '11:30').livre, false);
  });

  test('CT-72 cancelar não exclui o registro', async () => {
    const r = await pool.query("SELECT COUNT(*)::int n FROM consulta WHERE situacao = 'CANCELADA'");
    assert.ok(r.rows[0].n >= 1);
  });

  test('CT-81 todas as transições inválidas são recusadas', async () => {
    const d = diaUtil(30);
    const nova = async (hora) =>
      (await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: MARIA, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora })).body.id;
    const muda = (id, situacao) => api().patch(`/api/consultas/${id}/situacao`).set(h('recepcao')).send({ situacao });

    const a = await nova('08:00');
    assert.equal((await muda(a, 'CONCLUIDA')).status, 400, 'Agendada → Concluída direto');
    assert.equal((await muda(a, 'AGENDADA')).status, 400);
    assert.equal((await muda(a, 'XYZ')).status, 400);
    await muda(a, 'CANCELADA');
    for (const s of ['AGENDADA', 'CONFIRMADA', 'CONCLUIDA']) assert.equal((await muda(a, s)).status, 400, `Cancelada → ${s}`);

    const b = await nova('08:30');
    await muda(b, 'CONFIRMADA');
    await muda(b, 'CONCLUIDA');
    for (const s of ['AGENDADA', 'CONFIRMADA', 'CANCELADA']) assert.equal((await muda(b, s)).status, 400, `Concluída → ${s}`);
  });

  test('CT-82 médico não cancela (cancelamento é da recepção)', async () => {
    const d = diaUtil(30);
    const c = await api().post('/api/consultas').set(h('recepcao')).send({ paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data: d, hora: '09:00' });
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('ana')).send({ situacao: 'CANCELADA' })).status, 403);
    assert.equal((await api().patch(`/api/consultas/${c.body.id}/situacao`).set(h('ana')).send({ situacao: 'CONFIRMADA' })).status, 200);
  });
});

// ---------------------------------------------------------------- UC-10
describe('UC-10 Relatórios', () => {
  test('CT-90 filtros por médico e período; totais batem com a lista', async () => {
    const r = await api()
      .get('/api/relatorios/consultas')
      .query({ inicio: '2020-01-01', fim: '2099-12-31', medico_id: ANA })
      .set(h('admin'));
    assert.ok(r.body.consultas.every((c) => c.medico_nome === 'Dra. Ana Lima'));
    assert.equal(r.body.por_medico.length, 1);
    assert.equal(r.body.por_medico[0].total, r.body.total);
    const vazio = await api().get('/api/relatorios/consultas').query({ inicio: '2001-01-01', fim: '2001-01-31' }).set(h('admin'));
    assert.equal(vazio.body.total, 0);
  });

  test('CT-92 período invertido ou incompleto é recusado', async () => {
    assert.equal((await api().get('/api/relatorios/consultas').query({ inicio: '2026-12-31', fim: '2026-01-01' }).set(h('admin'))).status, 400);
    assert.equal((await api().get('/api/relatorios/consultas').query({ inicio: '2026-12-31' }).set(h('admin'))).status, 400);
  });
});

// ---------------------------------------------------------------- Fase D: banco (DER e diagrama de classes)
describe('DER: restrições garantidas pelo próprio PostgreSQL', () => {
  const falha = (sql, params, codigo) =>
    assert.rejects(pool.query(sql, params), (e) => e.code === codigo, sql);
  const hash = '$2a$04$abcdefghijklmnopqrstuuMpHn8k0Q7JqU3o2b1i8d6fQ0d7d7dGa';

  test('CT-100 usuario: CHECK do perfil e UNIQUE do login', async () => {
    await falha("INSERT INTO usuario (nome, login, senha_hash, perfil) VALUES ('x','x1',$1,'PACIENTE')", [hash], '23514');
    await falha("INSERT INTO usuario (nome, login, senha_hash, perfil) VALUES ('x','admin',$1,'MEDICO')", [hash], '23505');
  });

  test('CT-102/103/104 UNIQUE de CPF, CRM e nome da especialidade', async () => {
    await falha("INSERT INTO paciente (nome, cpf, telefone, data_nascimento) VALUES ('x','52998224725','1','2000-01-01')", [], '23505');
    await falha("INSERT INTO medico (nome, crm) VALUES ('x','12345-RN')", [], '23505');
    await falha("INSERT INTO especialidade (nome) VALUES ('Cardiologia')", [], '23505');
  });

  test('CT-105 Usuario 0..1 — 0..1 Medico: uma conta não vincula dois médicos', async () => {
    await falha('UPDATE medico SET usuario_id = 3 WHERE id = 2', [], '23505');
  });

  test('CT-106 Medico *—* Especialidade: par repetido é recusado pela PK composta', async () => {
    await falha('INSERT INTO medico_especialidade VALUES (1, 1)', [], '23505');
  });

  test('CT-107 horario_atendimento: CHECKs de dia, fim > início e duração > 0', async () => {
    await falha("INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim) VALUES (1, 7, '08:00','09:00')", [], '23514');
    await falha("INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim) VALUES (1, 6, '09:00','08:00')", [], '23514');
    await falha("INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim, duracao_min) VALUES (1, 6, '08:00','09:00', 0)", [], '23514');
  });

  test('CT-108 consulta: CHECK da situação e padrão AGENDADA (RN12)', async () => {
    await falha("INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora, situacao) VALUES (1,1,1,2,'2030-01-07','08:00','PERDIDA')", [], '23514');
    const r = await pool.query("INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora) VALUES (1,1,1,2,'2030-01-07','08:00') RETURNING situacao, id");
    assert.equal(r.rows[0].situacao, 'AGENDADA');
    await pool.query('DELETE FROM consulta WHERE id = $1', [r.rows[0].id]);
  });

  test('CT-109 índice parcial RN02: ignora consultas canceladas', async () => {
    const ins = "INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora, situacao) VALUES (1,1,1,2,'2030-01-08','08:00',$1) RETURNING id";
    const a = await pool.query(ins, ['CANCELADA']);
    const b = await pool.query(ins, ['CANCELADA']);
    const c = await pool.query(ins, ['AGENDADA']);
    await falha(ins, ['CONFIRMADA'], '23505');
    await pool.query('DELETE FROM consulta WHERE id = ANY($1)', [[a.rows[0].id, b.rows[0].id, c.rows[0].id]]);
  });

  test('CT-110 consulta: chaves estrangeiras para paciente, médico, especialidade e usuário', async () => {
    for (const cols of ['999,1,1,2', '1,999,1,2', '1,1,999,2', '1,1,1,999']) {
      await falha(`INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora) VALUES (${cols},'2030-01-09','08:00')`, [], '23503');
    }
  });

  test('CT-111 Medico ◆ HorarioAtendimento: composição (ON DELETE CASCADE)', async () => {
    const m = await pool.query("INSERT INTO medico (nome, crm) VALUES ('Temp','TEMP-1') RETURNING id");
    await pool.query("INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim) VALUES ($1, 1, '08:00','09:00')", [m.rows[0].id]);
    await pool.query('DELETE FROM medico WHERE id = $1', [m.rows[0].id]);
    const r = await pool.query('SELECT COUNT(*)::int n FROM horario_atendimento WHERE medico_id = $1', [m.rows[0].id]);
    assert.equal(r.rows[0].n, 0);
  });
});
