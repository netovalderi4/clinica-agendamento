// UC-5 Agendar consulta, UC-6 Consultar agenda,
// UC-8 Remarcar ou cancelar consulta, UC-9 Atualizar situação da consulta
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { horariosDoDia } = require('../agenda');
const { rota, texto, dataValida, horaValida, ErroHttp, idParam, SITUACOES } = require('../util');

router.use(autenticar);

const SELECT = `
  SELECT c.id, c.data, to_char(c.hora, 'HH24:MI') AS hora, c.situacao, c.observacao, c.criada_em,
         c.paciente_id, p.nome AS paciente_nome, p.telefone AS paciente_telefone, p.cpf AS paciente_cpf,
         c.medico_id, m.nome AS medico_nome,
         c.especialidade_id, e.nome AS especialidade_nome,
         c.registrada_por, u.nome AS registrada_por_nome
    FROM consulta c
    JOIN paciente p ON p.id = c.paciente_id
    JOIN medico m ON m.id = c.medico_id
    JOIN especialidade e ON e.id = c.especialidade_id
    JOIN usuario u ON u.id = c.registrada_por`;

async function buscar(id) {
  const r = await db.query(`${SELECT} WHERE c.id = $1`, [id]);
  if (!r.rows[0]) throw new ErroHttp(404, 'Consulta não encontrada.');
  return r.rows[0];
}

// RN02 + RN03: o horário precisa existir nas faixas do médico, não estar no passado e estar livre.
async function garantirHorarioLivre(medicoId, data, hora, ignorarConsultaId = 0) {
  const horarios = await horariosDoDia(medicoId, data, { ignorarConsultaId });
  const h = horarios.find((x) => x.hora === hora);
  if (!h) throw new ErroHttp(400, 'O horário escolhido está fora dos horários de atendimento do médico.'); // RN03
  if (h.passado) throw new ErroHttp(400, 'Não é possível agendar em uma data ou horário que já passou.');
  if (!h.livre) throw new ErroHttp(409, 'Este horário não está mais disponível. Escolha outro horário.'); // RN02 / E1
}

function lerDataHora(body) {
  const data = texto(body.data);
  const hora = texto(body.hora).slice(0, 5);
  if (!dataValida(data)) throw new ErroHttp(400, 'Informe uma data válida.');
  if (!horaValida(hora)) throw new ErroHttp(400, 'Informe um horário válido.');
  return { data, hora };
}

// UC-6 – Agenda por data e médico. O médico vê somente a própria agenda (RN08).
router.get(
  '/agenda',
  permitir('RECEPCIONISTA', 'MEDICO'),
  rota(async (req, res) => {
    const data = texto(req.query.data);
    if (!dataValida(data)) throw new ErroHttp(400, 'Informe uma data válida.');

    const params = [data];
    let filtro = '';
    if (req.usuario.perfil === 'MEDICO') {
      if (!req.usuario.medico_id) throw new ErroHttp(403, 'Sua conta não está vinculada a um médico. Procure o administrador.');
      params.push(req.usuario.medico_id);
      filtro = 'AND c.medico_id = $2';
    } else if (req.query.medico_id) {
      params.push(idParam(req.query.medico_id));
      filtro = 'AND c.medico_id = $2';
    }
    const r = await db.query(`${SELECT} WHERE c.data = $1 ${filtro} ORDER BY c.hora, m.nome`, params);
    res.json(r.rows);
  })
);

// Consultas de um paciente (para localizar uma consulta e remarcar/cancelar)
router.get(
  '/',
  permitir('RECEPCIONISTA'),
  rota(async (req, res) => {
    const pacienteId = idParam(req.query.paciente_id);
    const r = await db.query(`${SELECT} WHERE c.paciente_id = $1 ORDER BY c.data DESC, c.hora DESC`, [pacienteId]);
    res.json(r.rows);
  })
);

router.get(
  '/:id',
  permitir('RECEPCIONISTA', 'MEDICO'),
  rota(async (req, res) => {
    const c = await buscar(idParam(req.params.id));
    if (req.usuario.perfil === 'MEDICO' && c.medico_id !== req.usuario.medico_id) {
      throw new ErroHttp(403, 'Você só pode ver as consultas da sua agenda.');
    }
    res.json(c);
  })
);

// UC-5 – Agendar consulta
router.post(
  '/',
  permitir('RECEPCIONISTA'),
  rota(async (req, res) => {
    const pacienteId = idParam(req.body.paciente_id);
    const medicoId = idParam(req.body.medico_id);
    const especialidadeId = idParam(req.body.especialidade_id);
    const { data, hora } = lerDataHora(req.body);
    const observacao = texto(req.body.observacao) || null;

    const p = await db.query('SELECT 1 FROM paciente WHERE id = $1', [pacienteId]);
    if (!p.rowCount) throw new ErroHttp(400, 'Paciente não encontrado.');

    const m = await db.query('SELECT ativo FROM medico WHERE id = $1', [medicoId]);
    if (!m.rows[0]) throw new ErroHttp(400, 'Médico não encontrado.');
    if (!m.rows[0].ativo) throw new ErroHttp(400, 'Este médico está inativo e não recebe novos agendamentos.');

    // RN11 – a especialidade precisa ser uma das especialidades do médico
    const me = await db.query('SELECT 1 FROM medico_especialidade WHERE medico_id = $1 AND especialidade_id = $2', [
      medicoId,
      especialidadeId,
    ]);
    if (!me.rowCount) throw new ErroHttp(400, 'O médico escolhido não atende esta especialidade.');

    await garantirHorarioLivre(medicoId, data, hora);

    // RN12 – nova consulta começa como AGENDADA (valor padrão da coluna).
    // Se outra pessoa gravar o mesmo horário ao mesmo tempo, o índice único do banco
    // rejeita a gravação e o tratador de erros devolve 409 (RN02 / E1).
    const r = await db.query(
      `INSERT INTO consulta (paciente_id, medico_id, especialidade_id, registrada_por, data, hora, observacao)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [pacienteId, medicoId, especialidadeId, req.usuario.id, data, hora, observacao]
    );
    res.status(201).json(await buscar(r.rows[0].id));
  })
);

// UC-8 – Remarcar consulta para outro horário livre do mesmo médico
router.patch(
  '/:id/remarcar',
  permitir('RECEPCIONISTA'),
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const c = await buscar(id);
    if (!['AGENDADA', 'CONFIRMADA'].includes(c.situacao)) {
      throw new ErroHttp(400, 'Somente consultas agendadas ou confirmadas podem ser remarcadas.');
    }
    const { data, hora } = lerDataHora(req.body);
    if (data === c.data && hora === c.hora) throw new ErroHttp(400, 'Escolha uma data ou horário diferente do atual.');

    const m = await db.query('SELECT ativo FROM medico WHERE id = $1', [c.medico_id]);
    if (!m.rows[0].ativo) throw new ErroHttp(400, 'Este médico está inativo. Cancele a consulta e agende com outro médico.');

    await garantirHorarioLivre(c.medico_id, data, hora, id);
    // Após remarcar, a consulta volta a ficar "Agendada" até nova confirmação.
    await db.query(`UPDATE consulta SET data = $1, hora = $2, situacao = 'AGENDADA' WHERE id = $3`, [data, hora, id]);
    res.json(await buscar(id));
  })
);

// UC-9 – Atualizar situação. Cancelada e concluída são finais (não voltam para Agendada).
const TRANSICOES = {
  AGENDADA: ['CONFIRMADA', 'CANCELADA'],
  CONFIRMADA: ['CONCLUIDA', 'CANCELADA'],
  CANCELADA: [],
  CONCLUIDA: [],
};

router.patch(
  '/:id/situacao',
  permitir('RECEPCIONISTA', 'MEDICO'),
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const nova = req.body.situacao;
    if (!SITUACOES.includes(nova)) throw new ErroHttp(400, 'Situação inválida.');

    const c = await buscar(id);
    if (req.usuario.perfil === 'MEDICO') {
      if (c.medico_id !== req.usuario.medico_id) throw new ErroHttp(403, 'Você só pode alterar consultas da sua agenda.');
      if (nova === 'CANCELADA') throw new ErroHttp(403, 'O cancelamento é feito pela recepção.');
    }
    if (!TRANSICOES[c.situacao].includes(nova)) {
      throw new ErroHttp(400, `Não é possível mudar a consulta de ${c.situacao} para ${nova}.`);
    }
    await db.query('UPDATE consulta SET situacao = $1 WHERE id = $2', [nova, id]);
    res.json(await buscar(id));
  })
);

module.exports = router;
