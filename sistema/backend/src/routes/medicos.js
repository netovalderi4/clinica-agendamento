// UC-3 – Gerenciar médicos e especialidades
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { horariosDoDia } = require('../agenda');
const { rota, texto, dataValida, ErroHttp, idParam } = require('../util');

router.use(autenticar);

const SELECT = `
  SELECT m.id, m.nome, m.crm, m.ativo, m.usuario_id, u.login AS usuario_login,
         COALESCE(json_agg(json_build_object('id', e.id, 'nome', e.nome) ORDER BY e.nome)
                  FILTER (WHERE e.id IS NOT NULL), '[]') AS especialidades
    FROM medico m
    LEFT JOIN usuario u ON u.id = m.usuario_id
    LEFT JOIN medico_especialidade me ON me.medico_id = m.id
    LEFT JOIN especialidade e ON e.id = me.especialidade_id`;

async function buscar(id) {
  const r = await db.query(`${SELECT} WHERE m.id = $1 GROUP BY m.id, u.login`, [id]);
  if (!r.rows[0]) throw new ErroHttp(404, 'Médico não encontrado.');
  return r.rows[0];
}

// Lista médicos. Filtros: ?ativos=1 e ?especialidade_id=N (usado no agendamento).
router.get(
  '/',
  rota(async (req, res) => {
    const filtros = [];
    const params = [];
    if (req.query.ativos === '1') filtros.push('m.ativo');
    if (req.query.especialidade_id) {
      params.push(idParam(req.query.especialidade_id));
      filtros.push(`m.id IN (SELECT medico_id FROM medico_especialidade WHERE especialidade_id = $${params.length})`);
    }
    // RN08: o médico só enxerga o próprio cadastro
    if (req.usuario.perfil === 'MEDICO') {
      params.push(req.usuario.medico_id || 0);
      filtros.push(`m.id = $${params.length}`);
    }
    const where = filtros.length ? `WHERE ${filtros.join(' AND ')}` : '';
    const r = await db.query(`${SELECT} ${where} GROUP BY m.id, u.login ORDER BY m.ativo DESC, m.nome`, params);
    res.json(r.rows);
  })
);

router.get(
  '/:id',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    if (req.usuario.perfil === 'MEDICO' && req.usuario.medico_id !== id) {
      throw new ErroHttp(403, 'Seu perfil não tem permissão para esta função.');
    }
    res.json(await buscar(id));
  })
);

// UC-5, passo 3: horários do médico na data, com indicação de livres e ocupados
router.get(
  '/:id/horarios-livres',
  permitir('RECEPCIONISTA'),
  rota(async (req, res) => {
    const medico = await buscar(idParam(req.params.id));
    const data = texto(req.query.data);
    if (!dataValida(data)) throw new ErroHttp(400, 'Informe uma data válida.');
    if (!medico.ativo) return res.json([]);
    const ignorar = req.query.ignorar_consulta ? idParam(req.query.ignorar_consulta) : 0;
    res.json(await horariosDoDia(medico.id, data, { ignorarConsultaId: ignorar }));
  })
);

async function validar(body, ignorarId = 0) {
  const nome = texto(body.nome);
  const crm = texto(body.crm).toUpperCase();
  const especialidades = Array.isArray(body.especialidades) ? [...new Set(body.especialidades.map(Number))] : [];
  // E1 – dados obrigatórios e ao menos uma especialidade (RN05)
  if (!nome || !crm) throw new ErroHttp(400, 'Preencha nome e CRM do médico.');
  if (!especialidades.length) throw new ErroHttp(400, 'Selecione ao menos uma especialidade.');
  if (especialidades.some((e) => !Number.isInteger(e) || e <= 0)) throw new ErroHttp(400, 'Especialidade inválida.');

  const existentes = await db.query('SELECT id FROM especialidade WHERE id = ANY($1)', [especialidades]);
  if (existentes.rowCount !== especialidades.length) throw new ErroHttp(400, 'Especialidade não encontrada.');

  // E2 – CRM duplicado (RN05)
  const dup = await db.query('SELECT 1 FROM medico WHERE upper(crm) = $1 AND id <> $2', [crm, ignorarId]);
  if (dup.rowCount) throw new ErroHttp(409, 'Já existe um médico cadastrado com este CRM.');
  return { nome, crm, especialidades };
}

async function salvarEspecialidades(cliente, medicoId, especialidades) {
  await cliente.query('DELETE FROM medico_especialidade WHERE medico_id = $1', [medicoId]);
  for (const e of especialidades) {
    await cliente.query('INSERT INTO medico_especialidade (medico_id, especialidade_id) VALUES ($1,$2)', [medicoId, e]);
  }
}

router.post(
  '/',
  permitir('ADMINISTRADOR'),
  rota(async (req, res) => {
    const m = await validar(req.body);
    const id = await db.transacao(async (c) => {
      const r = await c.query('INSERT INTO medico (nome, crm) VALUES ($1,$2) RETURNING id', [m.nome, m.crm]);
      await salvarEspecialidades(c, r.rows[0].id, m.especialidades);
      return r.rows[0].id;
    });
    res.status(201).json(await buscar(id));
  })
);

router.put(
  '/:id',
  permitir('ADMINISTRADOR'),
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    await buscar(id);
    const m = await validar(req.body, id);
    await db.transacao(async (c) => {
      await c.query('UPDATE medico SET nome = $1, crm = $2 WHERE id = $3', [m.nome, m.crm, id]);
      await salvarEspecialidades(c, id, m.especialidades);
    });
    res.json(await buscar(id));
  })
);

// A2 – Desativar/reativar médico (histórico de consultas é mantido)
router.patch(
  '/:id/situacao',
  permitir('ADMINISTRADOR'),
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    if (typeof req.body.ativo !== 'boolean') throw new ErroHttp(400, 'Informe se o médico fica ativo ou não.');
    await buscar(id);
    await db.query('UPDATE medico SET ativo = $1 WHERE id = $2', [req.body.ativo, id]);
    res.json(await buscar(id));
  })
);

module.exports = router;
