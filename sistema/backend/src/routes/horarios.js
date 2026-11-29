// UC-4 – Gerenciar horários de atendimento (Administrador e Recepcionista)
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { gerarHorarios, consultasFuturasNaFaixa } = require('../agenda');
const { rota, horaValida, paraMinutos, ErroHttp, idParam } = require('../util');

router.use(autenticar, permitir('ADMINISTRADOR', 'RECEPCIONISTA'));

const SELECT = `
  SELECT id, medico_id, dia_semana, to_char(hora_inicio, 'HH24:MI') AS hora_inicio,
         to_char(hora_fim, 'HH24:MI') AS hora_fim, duracao_min
    FROM horario_atendimento`;

async function buscar(id) {
  const r = await db.query(`${SELECT} WHERE id = $1`, [id]);
  if (!r.rows[0]) throw new ErroHttp(404, 'Faixa de horário não encontrada.');
  return r.rows[0];
}

router.get(
  '/',
  rota(async (req, res) => {
    const medicoId = idParam(req.query.medico_id);
    const r = await db.query(`${SELECT} WHERE medico_id = $1 ORDER BY dia_semana, hora_inicio`, [medicoId]);
    res.json(r.rows);
  })
);

async function validar(body, ignorarId = 0) {
  const f = {
    medico_id: Number(body.medico_id),
    dia_semana: Number(body.dia_semana),
    hora_inicio: String(body.hora_inicio ?? '').slice(0, 5),
    hora_fim: String(body.hora_fim ?? '').slice(0, 5),
    duracao_min: Number(body.duracao_min ?? 30),
  };
  if (!Number.isInteger(f.medico_id) || f.medico_id <= 0) throw new ErroHttp(400, 'Selecione o médico.');
  if (!Number.isInteger(f.dia_semana) || f.dia_semana < 0 || f.dia_semana > 6) {
    throw new ErroHttp(400, 'Dia da semana inválido.');
  }
  if (!horaValida(f.hora_inicio) || !horaValida(f.hora_fim)) throw new ErroHttp(400, 'Informe hora inicial e final válidas.');
  if (!Number.isInteger(f.duracao_min) || f.duracao_min < 5 || f.duracao_min > 240) {
    throw new ErroHttp(400, 'A duração da consulta deve estar entre 5 e 240 minutos.');
  }
  // RN07 – hora final maior que a inicial
  if (paraMinutos(f.hora_fim) <= paraMinutos(f.hora_inicio)) {
    throw new ErroHttp(400, 'A hora final deve ser maior que a hora inicial.');
  }
  if (paraMinutos(f.hora_fim) - paraMinutos(f.hora_inicio) < f.duracao_min) {
    throw new ErroHttp(400, 'A faixa é menor que a duração de uma consulta.');
  }

  const medico = await db.query('SELECT ativo FROM medico WHERE id = $1', [f.medico_id]);
  if (!medico.rows[0]) throw new ErroHttp(400, 'Médico não encontrado.');
  if (!medico.rows[0].ativo) throw new ErroHttp(400, 'Não é possível cadastrar horários para um médico inativo.');

  // RN07 – faixas do mesmo médico não podem se sobrepor
  const sobreposta = await db.query(
    `SELECT to_char(hora_inicio, 'HH24:MI') AS ini, to_char(hora_fim, 'HH24:MI') AS fim
       FROM horario_atendimento
      WHERE medico_id = $1 AND dia_semana = $2 AND id <> $3
        AND hora_inicio < $5 AND hora_fim > $4`,
    [f.medico_id, f.dia_semana, ignorarId, f.hora_inicio, f.hora_fim]
  );
  if (sobreposta.rowCount) {
    const s = sobreposta.rows[0];
    throw new ErroHttp(409, `A faixa se sobrepõe a outra faixa do mesmo dia (${s.ini}–${s.fim}).`);
  }
  return f;
}

router.post(
  '/',
  rota(async (req, res) => {
    const f = await validar(req.body);
    const r = await db.query(
      `INSERT INTO horario_atendimento (medico_id, dia_semana, hora_inicio, hora_fim, duracao_min)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [f.medico_id, f.dia_semana, f.hora_inicio, f.hora_fim, f.duracao_min]
    );
    res.status(201).json(await buscar(r.rows[0].id));
  })
);

// A1 – Alterar faixa. Não pode deixar consultas futuras fora dos novos horários (RN06).
router.put(
  '/:id',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const atual = await buscar(id);
    const f = await validar({ ...req.body, medico_id: atual.medico_id }, id);

    const futuras = await db.query(
      `SELECT to_char(hora, 'HH24:MI') AS hora FROM consulta
        WHERE medico_id = $1 AND situacao IN ('AGENDADA','CONFIRMADA') AND data >= CURRENT_DATE
          AND EXTRACT(DOW FROM data) = $2 AND hora >= $3 AND hora < $4`,
      [atual.medico_id, atual.dia_semana, atual.hora_inicio, atual.hora_fim]
    );
    const novos = new Set(f.dia_semana === atual.dia_semana ? gerarHorarios(f) : []);
    const prejudicadas = futuras.rows.filter((c) => !novos.has(c.hora)).length;
    if (prejudicadas) {
      throw new ErroHttp(
        409,
        `Existem ${prejudicadas} consulta(s) futura(s) que ficariam fora da nova faixa. Remarque ou cancele essas consultas antes.`
      );
    }

    await db.query(
      'UPDATE horario_atendimento SET dia_semana = $1, hora_inicio = $2, hora_fim = $3, duracao_min = $4 WHERE id = $5',
      [f.dia_semana, f.hora_inicio, f.hora_fim, f.duracao_min, id]
    );
    res.json(await buscar(id));
  })
);

// A1 / E2 – Remover faixa (bloqueado se houver consultas futuras – RN06)
router.delete(
  '/:id',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const faixa = await buscar(id);
    const total = await consultasFuturasNaFaixa(faixa);
    if (total) {
      throw new ErroHttp(
        409,
        `Existem ${total} consulta(s) futura(s) nesta faixa. Remarque ou cancele essas consultas antes de remover.`
      );
    }
    await db.query('DELETE FROM horario_atendimento WHERE id = $1', [id]);
    res.status(204).end();
  })
);

module.exports = router;
