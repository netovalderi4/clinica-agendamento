// Testes automatizados da API, cobrindo as regras de negócio (RN01–RN12) e a métrica MS-1.
// Usam um banco separado (clinica_test), recriado a cada execução com os dados fictícios.
process.env.DB_NAME = 'clinica_test';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { recriarBanco } = require('../db/setup');

let app, pool;
const tokens = {};

// Próximo dia útil a pelo menos "dias" dias de hoje (evita as consultas do seed)
function diaUtil(dias) {
  for (let i = dias; ; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() >= 1 && d.getDay() <= 5) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }
}
function proximoDomingo() {
  for (let i = 1; ; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() === 0) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }
}

const api = () => request(app);
const como = (perfil) => ({ Authorization: `Bearer ${tokens[perfil]}` });

async function login(login, senha) {
  return api().post('/api/auth/login').send({ login, senha });
}

before(async () => {
  await recriarBanco('clinica_test', { silencioso: true });
  app = require('../src/app');
  pool = require('../src/db').pool;
  tokens.admin = (await login('admin', 'admin123')).body.token;
  tokens.recepcao = (await login('recepcao', 'recepcao123')).body.token;
  tokens.ana = (await login('ana.lima', 'medico123')).body.token;
  tokens.bruno = (await login('bruno.costa', 'medico123')).body.token;
});

after(async () => {
  await pool.end();
});

// Ids do seed
const ANA = 1, BRUNO = 2, CARLA = 3;
const CLINICA_GERAL = 1, CARDIOLOGIA = 2, PEDIATRIA = 3;
const JOAO = 1, MARIA = 2;

describe('UC-1 Login e RN01 (perfis)', () => {
  test('login válido devolve token e perfil', async () => {
    const r = await login('admin', 'admin123');
    assert.equal(r.status, 200);
    assert.ok(r.body.token);
    assert.equal(r.body.usuario.perfil, 'ADMINISTRADOR');
    assert.equal(r.body.usuario.senha_hash, undefined);
  });

  test('E1: senha errada e login inexistente têm a mesma mensagem genérica', async () => {
    const a = await login('admin', 'errada');
    const b = await login('ninguem', 'qualquer');
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.body.erro, b.body.erro);
  });

  test('sem token não acessa nada', async () => {
    assert.equal((await api().get('/api/pacientes')).status, 401);
  });

  test('RN01: recepcionista não gerencia usuários; médico não acessa pacientes', async () => {
    assert.equal((await api().get('/api/usuarios').set(como('recepcao'))).status, 403);
    assert.equal((await api().get('/api/pacientes').set(como('ana'))).status, 403);
    assert.equal((await api().post('/api/medicos').set(como('recepcao')).send({})).status, 403);
  });

  test('RN09: senha é guardada como hash bcrypt', async () => {
    const r = await pool.query("SELECT senha_hash FROM usuario WHERE login = 'admin'");
    assert.match(r.rows[0].senha_hash, /^\$2[aby]\$/);
  });
});

describe('UC-7 Usuários (RN10)', () => {
  let novoId;
  test('admin cria usuário e login duplicado é rejeitado', async () => {
    const r = await api()
      .post('/api/usuarios')
      .set(como('admin'))
      .send({ nome: 'Recepção 2', login: 'recepcao2', senha: 'segredo1', perfil: 'RECEPCIONISTA' });
    assert.equal(r.status, 201);
    novoId = r.body.id;
    const dup = await api()
      .post('/api/usuarios')
      .set(como('admin'))
      .send({ nome: 'X', login: 'recepcao2', senha: 'segredo1', perfil: 'RECEPCIONISTA' });
    assert.equal(dup.status, 409);
  });

  test('conta de médico exige médico vinculado', async () => {
    const r = await api()
      .post('/api/usuarios')
      .set(como('admin'))
      .send({ nome: 'Dra. Carla', login: 'carla', senha: 'medico123', perfil: 'MEDICO' });
    assert.equal(r.status, 400);
    const ok = await api()
      .post('/api/usuarios')
      .set(como('admin'))
      .send({ nome: 'Dra. Carla', login: 'carla', senha: 'medico123', perfil: 'MEDICO', medico_id: CARLA });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.medico_id, CARLA);
  });

  test('E2: usuário desativado não consegue entrar e o token deixa de valer', async () => {
    const t = (await login('recepcao2', 'segredo1')).body.token;
    const r = await api().patch(`/api/usuarios/${novoId}/situacao`).set(como('admin')).send({ ativo: false });
    assert.equal(r.status, 200);
    assert.equal((await login('recepcao2', 'segredo1')).status, 403);
    assert.equal((await api().get('/api/pacientes').set({ Authorization: `Bearer ${t}` })).status, 401);
  });
});

describe('UC-2 Pacientes (RN04)', () => {
  test('cadastra, pesquisa por nome, CPF e telefone', async () => {
    const r = await api()
      .post('/api/pacientes')
      .set(como('recepcao'))
      .send({ nome: 'Paciente Teste', cpf: '935.411.347-80', telefone: '(84) 98888-7777', data_nascimento: '1990-05-05' });
    assert.equal(r.status, 201);
    assert.equal(r.body.cpf, '93541134780');
    for (const busca of ['paciente te', '93541', '988887777']) {
      const b = await api().get('/api/pacientes').query({ busca }).set(como('recepcao'));
      assert.ok(b.body.some((p) => p.id === r.body.id), `busca "${busca}" deveria encontrar`);
    }
  });

  test('RN04: CPF repetido é rejeitado', async () => {
    const r = await api()
      .post('/api/pacientes')
      .set(como('recepcao'))
      .send({ nome: 'Outro', cpf: '52998224725', telefone: '84999990000', data_nascimento: '1990-01-01' });
    assert.equal(r.status, 409);
  });

  test('E1: dados obrigatórios e CPF inválido', async () => {
    const a = await api().post('/api/pacientes').set(como('recepcao')).send({ nome: 'Sem dados' });
    assert.equal(a.status, 400);
    const b = await api()
      .post('/api/pacientes')
      .set(como('recepcao'))
      .send({ nome: 'X', cpf: '12345678900', telefone: '84999990000', data_nascimento: '1990-01-01' });
    assert.equal(b.status, 400);
  });
});

describe('UC-3 Médicos e especialidades (RN05)', () => {
  test('médico precisa de ao menos uma especialidade', async () => {
    const r = await api().post('/api/medicos').set(como('admin')).send({ nome: 'Dr. X', crm: '999-RN', especialidades: [] });
    assert.equal(r.status, 400);
  });

  test('CRM duplicado é rejeitado', async () => {
    const r = await api()
      .post('/api/medicos')
      .set(como('admin'))
      .send({ nome: 'Dr. X', crm: '12345-rn', especialidades: [CLINICA_GERAL] });
    assert.equal(r.status, 409);
  });

  test('especialidade duplicada é rejeitada', async () => {
    const r = await api().post('/api/especialidades').set(como('admin')).send({ nome: 'cardiologia' });
    assert.equal(r.status, 409);
  });
});

describe('UC-4 Horários (RN06, RN07)', () => {
  test('RN07: hora final menor que a inicial', async () => {
    const r = await api()
      .post('/api/horarios')
      .set(como('recepcao'))
      .send({ medico_id: ANA, dia_semana: 6, hora_inicio: '12:00', hora_fim: '08:00', duracao_min: 30 });
    assert.equal(r.status, 400);
  });

  test('RN07: faixas sobrepostas no mesmo dia', async () => {
    const r = await api()
      .post('/api/horarios')
      .set(como('recepcao'))
      .send({ medico_id: ANA, dia_semana: 1, hora_inicio: '11:00', hora_fim: '13:00', duracao_min: 30 });
    assert.equal(r.status, 409);
  });

  test('faixa válida é cadastrada e pode ser removida se não houver consultas', async () => {
    const r = await api()
      .post('/api/horarios')
      .set(como('admin'))
      .send({ medico_id: ANA, dia_semana: 6, hora_inicio: '08:00', hora_fim: '10:00', duracao_min: 30 });
    assert.equal(r.status, 201);
    assert.equal((await api().delete(`/api/horarios/${r.body.id}`).set(como('admin'))).status, 204);
  });

  test('RN06: faixa com consultas futuras não pode ser removida', async () => {
    // As consultas do seed são da Dra. Ana no próximo dia útil
    const faixas = await api().get('/api/horarios').query({ medico_id: ANA }).set(como('admin'));
    const r = await pool.query("SELECT EXTRACT(DOW FROM data)::int AS dow FROM consulta WHERE medico_id = $1 LIMIT 1", [ANA]);
    const faixa = faixas.body.find((f) => f.dia_semana === r.rows[0].dow);
    const del = await api().delete(`/api/horarios/${faixa.id}`).set(como('admin'));
    assert.equal(del.status, 409);
  });
});

describe('UC-5 Agendamento (RN02, RN03, RN11, RN12) e MS-1', () => {
  const data = diaUtil(8);
  const base = { paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data };

  test('horários livres seguem as faixas do médico (08:00–12:00, 30 min = 8 horários)', async () => {
    const r = await api().get(`/api/medicos/${ANA}/horarios-livres`).query({ data }).set(como('recepcao'));
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.body.map((h) => h.hora),
      ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30']
    );
  });

  test('RN12: consulta nova começa como AGENDADA e registra quem marcou', async () => {
    const r = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, hora: '09:00' });
    assert.equal(r.status, 201);
    assert.equal(r.body.situacao, 'AGENDADA');
    assert.equal(r.body.registrada_por_nome, 'Maria Recepção');
  });

  test('RN02: segundo agendamento no mesmo horário é bloqueado e o horário some da lista', async () => {
    const r = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, paciente_id: MARIA, hora: '09:00' });
    assert.equal(r.status, 409);
    const livres = await api().get(`/api/medicos/${ANA}/horarios-livres`).query({ data }).set(como('recepcao'));
    assert.equal(livres.body.find((h) => h.hora === '09:00').livre, false);
  });

  test('MS-1: 10 tentativas simultâneas no mesmo horário geram exatamente 1 consulta', async () => {
    const tentativas = await Promise.all(
      Array.from({ length: 10 }, () =>
        api().post('/api/consultas').set(como('recepcao')).send({ ...base, paciente_id: MARIA, hora: '10:30' })
      )
    );
    const sucesso = tentativas.filter((r) => r.status === 201).length;
    const conflito = tentativas.filter((r) => r.status === 409).length;
    assert.equal(sucesso, 1);
    assert.equal(conflito, 9);
    const r = await pool.query(
      "SELECT COUNT(*)::int AS n FROM consulta WHERE medico_id = $1 AND data = $2 AND hora = '10:30'",
      [ANA, data]
    );
    assert.equal(r.rows[0].n, 1);
  });

  test('RN02 no banco: o índice único barra mesmo uma inserção direta', async () => {
    await assert.rejects(
      pool.query(
        `INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora)
         VALUES ($1,$2,$3,2,$4,'09:00')`,
        [MARIA, ANA, CLINICA_GERAL, data]
      ),
      (e) => e.code === '23505'
    );
  });

  test('RN03: horário fora da faixa ou em dia sem atendimento é rejeitado', async () => {
    const a = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, hora: '13:00' });
    assert.equal(a.status, 400);
    const b = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, hora: '08:15' });
    assert.equal(b.status, 400);
    const c = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, data: proximoDomingo(), hora: '08:00' });
    assert.equal(c.status, 400);
  });

  test('RN11: especialidade precisa ser do médico', async () => {
    const r = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, especialidade_id: PEDIATRIA, hora: '11:00' });
    assert.equal(r.status, 400);
  });

  test('não agenda no passado', async () => {
    const r = await api().post('/api/consultas').set(como('recepcao')).send({ ...base, data: '2020-01-06', hora: '08:00' });
    assert.equal(r.status, 400);
  });

  test('médico não pode agendar', async () => {
    const r = await api().post('/api/consultas').set(como('ana')).send({ ...base, hora: '11:30' });
    assert.equal(r.status, 403);
  });
});

describe('UC-6 Agenda (RN08)', () => {
  const data = diaUtil(8);

  test('recepcionista vê a agenda filtrada por médico', async () => {
    const r = await api().get('/api/consultas/agenda').query({ data, medico_id: ANA }).set(como('recepcao'));
    assert.equal(r.status, 200);
    assert.ok(r.body.length >= 2);
    assert.ok(r.body.every((c) => c.medico_id === ANA));
    assert.ok(r.body[0].paciente_telefone);
  });

  test('RN08: médico vê só a própria agenda, mesmo pedindo outro médico', async () => {
    const r = await api().get('/api/consultas/agenda').query({ data, medico_id: ANA }).set(como('bruno'));
    assert.equal(r.status, 200);
    assert.ok(r.body.every((c) => c.medico_id === BRUNO));
    const outro = await api().get(`/api/medicos/${ANA}`).set(como('bruno'));
    assert.equal(outro.status, 403);
  });
});

describe('UC-8 e UC-9 Remarcar, cancelar e situação', () => {
  const data = diaUtil(8);
  let id;

  before(async () => {
    const r = await api()
      .post('/api/consultas')
      .set(como('recepcao'))
      .send({ paciente_id: MARIA, medico_id: ANA, especialidade_id: CARDIOLOGIA, data, hora: '11:00' });
    id = r.body.id;
  });

  test('remarcar para horário ocupado é bloqueado; para horário livre funciona', async () => {
    const ocupado = await api().patch(`/api/consultas/${id}/remarcar`).set(como('recepcao')).send({ data, hora: '09:00' });
    assert.equal(ocupado.status, 409);
    const ok = await api().patch(`/api/consultas/${id}/remarcar`).set(como('recepcao')).send({ data, hora: '11:30' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.hora, '11:30');
  });

  test('fluxo de situação: confirmar, concluir e não voltar para agendada', async () => {
    let r = await api().patch(`/api/consultas/${id}/situacao`).set(como('recepcao')).send({ situacao: 'CONFIRMADA' });
    assert.equal(r.body.situacao, 'CONFIRMADA');
    r = await api().patch(`/api/consultas/${id}/situacao`).set(como('ana')).send({ situacao: 'CONCLUIDA' });
    assert.equal(r.body.situacao, 'CONCLUIDA');
    r = await api().patch(`/api/consultas/${id}/situacao`).set(como('recepcao')).send({ situacao: 'AGENDADA' });
    assert.equal(r.status, 400);
  });

  test('médico não altera consulta de outro médico', async () => {
    const r = await api().patch(`/api/consultas/${id}/situacao`).set(como('bruno')).send({ situacao: 'CONCLUIDA' });
    assert.equal(r.status, 403);
  });

  test('cancelar libera o horário para novo agendamento', async () => {
    const c = await api()
      .post('/api/consultas')
      .set(como('recepcao'))
      .send({ paciente_id: JOAO, medico_id: ANA, especialidade_id: CLINICA_GERAL, data, hora: '08:00' });
    assert.equal(c.status, 201);
    const cancel = await api().patch(`/api/consultas/${c.body.id}/situacao`).set(como('recepcao')).send({ situacao: 'CANCELADA' });
    assert.equal(cancel.body.situacao, 'CANCELADA');
    const nova = await api()
      .post('/api/consultas')
      .set(como('recepcao'))
      .send({ paciente_id: MARIA, medico_id: ANA, especialidade_id: CLINICA_GERAL, data, hora: '08:00' });
    assert.equal(nova.status, 201);
  });
});

describe('UC-10 Relatórios', () => {
  test('admin gera relatório por período com totais por situação e por médico', async () => {
    const r = await api()
      .get('/api/relatorios/consultas')
      .query({ inicio: '2020-01-01', fim: '2099-12-31' })
      .set(como('admin'));
    assert.equal(r.status, 200);
    assert.equal(r.body.total, r.body.consultas.length);
    const soma = Object.values(r.body.por_situacao).reduce((a, b) => a + b, 0);
    assert.equal(soma, r.body.total);
    assert.ok(r.body.por_situacao.CANCELADA >= 1);
  });

  test('filtro por situação', async () => {
    const r = await api()
      .get('/api/relatorios/consultas')
      .query({ inicio: '2020-01-01', fim: '2099-12-31', situacao: 'CONCLUIDA' })
      .set(como('admin'));
    assert.ok(r.body.consultas.every((c) => c.situacao === 'CONCLUIDA'));
  });

  test('somente administrador', async () => {
    const r = await api().get('/api/relatorios/consultas').query({ inicio: '2020-01-01', fim: '2099-12-31' }).set(como('recepcao'));
    assert.equal(r.status, 403);
  });
});
