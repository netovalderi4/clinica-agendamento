// UC-10 – Emitir relatórios básicos (Administrador): consultas por período, médico e situação
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { rota, texto, dataValida, ErroHttp, idParam, SITUACOES } = require('../util');

router.use(autenticar, permitir('ADMINISTRADOR'));

router.get(
  '/consultas',
  rota(async (req, res) => {
    const inicio = texto(req.query.inicio);
    const fim = texto(req.query.fim);
    if (!dataValida(inicio) || !dataValida(fim)) throw new ErroHttp(400, 'Informe a data inicial e a data final.');
    if (fim < inicio) throw new ErroHttp(400, 'A data final deve ser igual ou posterior à inicial.');

    const params = [inicio, fim];
    let filtro = '';
    if (req.query.medico_id) {
      params.push(idParam(req.query.medico_id));
      filtro += ` AND c.medico_id = $${params.length}`;
    }
    if (req.query.situacao) {
      if (!SITUACOES.includes(req.query.situacao)) throw new ErroHttp(400, 'Situação inválida.');
      params.push(req.query.situacao);
      filtro += ` AND c.situacao = $${params.length}`;
    }
    const where = `WHERE c.data BETWEEN $1 AND $2 ${filtro}`;

    const [consultas, porSituacao, porMedico] = await Promise.all([
      db.query(
        `SELECT c.id, c.data, to_char(c.hora, 'HH24:MI') AS hora, c.situacao,
                p.nome AS paciente_nome, m.nome AS medico_nome, e.nome AS especialidade_nome
           FROM consulta c
           JOIN paciente p ON p.id = c.paciente_id
           JOIN medico m ON m.id = c.medico_id
           JOIN especialidade e ON e.id = c.especialidade_id
           ${where} ORDER BY c.data, c.hora`,
        params
      ),
      db.query(`SELECT c.situacao, COUNT(*)::int AS total FROM consulta c ${where} GROUP BY c.situacao`, params),
      db.query(
        `SELECT m.id, m.nome, COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE c.situacao = 'CONCLUIDA')::int AS concluidas,
                COUNT(*) FILTER (WHERE c.situacao = 'CANCELADA')::int AS canceladas
           FROM consulta c JOIN medico m ON m.id = c.medico_id
           ${where} GROUP BY m.id ORDER BY total DESC, m.nome`,
        params
      ),
    ]);

    const totais = Object.fromEntries(SITUACOES.map((s) => [s, 0]));
    porSituacao.rows.forEach((r) => (totais[r.situacao] = r.total));

    res.json({
      total: consultas.rowCount,
      por_situacao: totais,
      por_medico: porMedico.rows,
      consultas: consultas.rows,
    });
  })
);

module.exports = router;
