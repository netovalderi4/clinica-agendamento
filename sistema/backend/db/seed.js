// Dados fictícios para desenvolvimento e apresentação (RIS-4 / DEP-2: nenhum dado real).
const bcrypt = require('bcryptjs');

// Data local no formato AAAA-MM-DD, deslocada em "dias" a partir de hoje.
function dataLocal(dias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Próximo dia útil (segunda a sexta) a partir de hoje + "inicio" dias.
function proximoDiaUtil(inicio = 0) {
  for (let i = inicio; ; i++) {
    const dia = new Date();
    dia.setDate(dia.getDate() + i);
    if (dia.getDay() >= 1 && dia.getDay() <= 5) return dataLocal(i);
  }
}

async function seed(db) {
  const hash = (s) => bcrypt.hashSync(s, 10);

  const usuarios = [
    ['Administrador da Clínica', 'admin', hash('admin123'), 'ADMINISTRADOR'],
    ['Maria Recepção', 'recepcao', hash('recepcao123'), 'RECEPCIONISTA'],
    ['Dra. Ana Lima', 'ana.lima', hash('medico123'), 'MEDICO'],
    ['Dr. Bruno Costa', 'bruno.costa', hash('medico123'), 'MEDICO'],
  ];
  const ids = {};
  for (const [nome, login, senha, perfil] of usuarios) {
    const r = await db.query(
      'INSERT INTO usuario (nome, login, senha_hash, perfil) VALUES ($1,$2,$3,$4) RETURNING id',
      [nome, login, senha, perfil]
    );
    ids[login] = r.rows[0].id;
  }

  const esp = {};
  for (const nome of ['Clínica Geral', 'Cardiologia', 'Pediatria', 'Dermatologia']) {
    const r = await db.query('INSERT INTO especialidade (nome) VALUES ($1) RETURNING id', [nome]);
    esp[nome] = r.rows[0].id;
  }

  const medicos = [
    ['Dra. Ana Lima', '12345-RN', ids['ana.lima'], ['Clínica Geral', 'Cardiologia']],
    ['Dr. Bruno Costa', '23456-RN', ids['bruno.costa'], ['Pediatria']],
    ['Dra. Carla Souza', '34567-RN', null, ['Dermatologia', 'Clínica Geral']],
  ];
  const med = {};
  for (const [nome, crm, usuarioId, especialidades] of medicos) {
    const r = await db.query(
      'INSERT INTO medico (nome, crm, usuario_id) VALUES ($1,$2,$3) RETURNING id',
      [nome, crm, usuarioId]
    );
    med[nome] = r.rows[0].id;
    for (const e of especialidades) {
      await db.query('INSERT INTO medico_especialidade VALUES ($1,$2)', [r.rows[0].id, esp[e]]);
    }
  }

  // Horários semanais (1 = segunda ... 5 = sexta)
  const horarios = [
    ...[1, 2, 3, 4, 5].map((d) => [med['Dra. Ana Lima'], d, '08:00', '12:00', 30]),
    ...[1, 3, 5].map((d) => [med['Dr. Bruno Costa'], d, '13:00', '17:00', 20]),
    ...[2, 4].map((d) => [med['Dra. Carla Souza'], d, '08:00', '11:00', 30]),
    ...[2, 4].map((d) => [med['Dra. Carla Souza'], d, '14:00', '18:00', 30]),
  ];
  for (const h of horarios) {
    await db.query(
      'INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim, duracao_min) VALUES ($1,$2,$3,$4,$5)',
      h
    );
  }

  const pacientes = [
    ['João da Silva', '52998224725', '(84) 99911-0001', '1985-03-12'],
    ['Maria Oliveira', '11144477735', '(84) 99911-0002', '1992-07-25'],
    ['Pedro Santos', '39053344705', '(84) 99911-0003', '2015-11-02'],
    ['Ana Beatriz Rocha', '15350946056', '(84) 99911-0004', '1978-01-30'],
    ['Lucas Fernandes', '71428793860', '(84) 99911-0005', '2001-09-18'],
  ];
  const pac = [];
  for (const p of pacientes) {
    const r = await db.query(
      'INSERT INTO paciente (nome, cpf, telefone, data_nascimento) VALUES ($1,$2,$3,$4) RETURNING id',
      p
    );
    pac.push(r.rows[0].id);
  }

  // Algumas consultas no próximo dia útil (a partir de amanhã) para a agenda não ficar vazia.
  const dia = proximoDiaUtil(1);
  const consultas = [
    [pac[0], med['Dra. Ana Lima'], esp['Clínica Geral'], dia, '08:00', 'AGENDADA'],
    [pac[1], med['Dra. Ana Lima'], esp['Cardiologia'], dia, '08:30', 'CONFIRMADA'],
    [pac[3], med['Dra. Ana Lima'], esp['Clínica Geral'], dia, '10:00', 'AGENDADA'],
  ];
  for (const [p, m, e, d, h, s] of consultas) {
    await db.query(
      `INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora, situacao)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [p, m, e, ids['recepcao'], d, h, s]
    );
  }
}

module.exports = { seed, dataLocal };
