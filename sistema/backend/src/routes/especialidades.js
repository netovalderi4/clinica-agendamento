// UC-3 (A1) – Cadastrar especialidades
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { rota, texto, ErroHttp, idParam } = require('../util');

router.use(autenticar);

// Lista com a quantidade de médicos ativos de cada especialidade
router.get(
  '/',
  rota(async (req, res) => {
    const r = await db.query(
      `SELECT e.id, e.nome, COUNT(m.id)::int AS total_medicos
         FROM especialidade e
         LEFT JOIN medico_especialidade me ON me.especialidade_id = e.id
         LEFT JOIN medico m ON m.id = me.medico_id AND m.ativo
        GROUP BY e.id ORDER BY e.nome`
    );
    res.json(r.rows);
  })
);

async function nomeEmUso(nome, ignorarId = 0) {
  const r = await db.query('SELECT 1 FROM especialidade WHERE lower(nome) = lower($1) AND id <> $2', [nome, ignorarId]);
  return r.rowCount > 0;
}

router.post(
  '/',
  permitir('ADMINISTRADOR'),
  rota(async (req, res) => {
    const nome = texto(req.body.nome);
    if (!nome) throw new ErroHttp(400, 'Informe o nome da especialidade.');
    if (await nomeEmUso(nome)) throw new ErroHttp(409, 'Esta especialidade já está cadastrada.'); // E2
    const r = await db.query('INSERT INTO especialidade (nome) VALUES ($1) RETURNING id, nome', [nome]);
    res.status(201).json(r.rows[0]);
  })
);

router.put(
  '/:id',
  permitir('ADMINISTRADOR'),
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const nome = texto(req.body.nome);
    if (!nome) throw new ErroHttp(400, 'Informe o nome da especialidade.');
    if (await nomeEmUso(nome, id)) throw new ErroHttp(409, 'Esta especialidade já está cadastrada.');
    const r = await db.query('UPDATE especialidade SET nome = $1 WHERE id = $2 RETURNING id, nome', [nome, id]);
    if (!r.rows[0]) throw new ErroHttp(404, 'Especialidade não encontrada.');
    res.json(r.rows[0]);
  })
);

module.exports = router;
