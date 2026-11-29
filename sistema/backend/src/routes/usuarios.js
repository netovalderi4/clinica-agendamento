// UC-7 – Gerenciar usuários e perfis (somente Administrador)
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { rota, texto, ErroHttp, PERFIS, idParam } = require('../util');

router.use(autenticar, permitir('ADMINISTRADOR'));

const SELECT = `
  SELECT u.id, u.nome, u.login, u.perfil, u.ativo, u.criado_em,
         m.id AS medico_id, m.nome AS medico_nome
    FROM usuario u LEFT JOIN medico m ON m.usuario_id = u.id`;

async function buscar(id) {
  const r = await db.query(`${SELECT} WHERE u.id = $1`, [id]);
  if (!r.rows[0]) throw new ErroHttp(404, 'Usuário não encontrado.');
  return r.rows[0];
}

// Valida e vincula a conta de perfil Médico ao cadastro do médico (A1).
async function vincularMedico(client, usuarioId, perfil, medicoId) {
  await client.query('UPDATE medico SET usuario_id = NULL WHERE usuario_id = $1', [usuarioId]);
  if (perfil !== 'MEDICO') return;
  const id = Number(medicoId);
  if (!Number.isInteger(id) || id <= 0) throw new ErroHttp(400, 'Selecione o médico correspondente à conta.');
  const r = await client.query('SELECT usuario_id FROM medico WHERE id = $1', [id]);
  if (!r.rows[0]) throw new ErroHttp(400, 'Médico não encontrado.');
  if (r.rows[0].usuario_id && r.rows[0].usuario_id !== usuarioId) {
    throw new ErroHttp(409, 'Este médico já possui uma conta de acesso.');
  }
  await client.query('UPDATE medico SET usuario_id = $1 WHERE id = $2', [usuarioId, id]);
}

router.get(
  '/',
  rota(async (req, res) => {
    const r = await db.query(`${SELECT} ORDER BY u.ativo DESC, u.nome`);
    res.json(r.rows);
  })
);

router.post(
  '/',
  rota(async (req, res) => {
    const nome = texto(req.body.nome);
    const login = texto(req.body.login);
    const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
    const perfil = req.body.perfil;
    if (!nome || !login || !senha || !perfil) throw new ErroHttp(400, 'Preencha nome, login, senha e perfil.');
    if (!PERFIS.includes(perfil)) throw new ErroHttp(400, 'Perfil inválido.');
    if (senha.length < 6) throw new ErroHttp(400, 'A senha deve ter pelo menos 6 caracteres.');

    const existe = await db.query('SELECT 1 FROM usuario WHERE login = $1', [login]);
    if (existe.rowCount) throw new ErroHttp(409, 'Este login já está em uso.');

    const id = await db.transacao(async (c) => {
      const r = await c.query(
        'INSERT INTO usuario (nome, login, senha_hash, perfil) VALUES ($1,$2,$3,$4) RETURNING id',
        [nome, login, await bcrypt.hash(senha, 10), perfil]
      );
      await vincularMedico(c, r.rows[0].id, perfil, req.body.medico_id);
      return r.rows[0].id;
    });
    res.status(201).json(await buscar(id));
  })
);

router.put(
  '/:id',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const atual = await buscar(id);
    const nome = texto(req.body.nome) || atual.nome;
    const login = texto(req.body.login) || atual.login;
    const perfil = req.body.perfil || atual.perfil;
    const senha = typeof req.body.senha === 'string' ? req.body.senha : '';
    if (!PERFIS.includes(perfil)) throw new ErroHttp(400, 'Perfil inválido.');
    if (senha && senha.length < 6) throw new ErroHttp(400, 'A senha deve ter pelo menos 6 caracteres.');
    if (id === req.usuario.id && perfil !== 'ADMINISTRADOR') {
      throw new ErroHttp(400, 'Você não pode remover o seu próprio perfil de administrador.');
    }

    const dup = await db.query('SELECT 1 FROM usuario WHERE login = $1 AND id <> $2', [login, id]);
    if (dup.rowCount) throw new ErroHttp(409, 'Este login já está em uso.');

    await db.transacao(async (c) => {
      await c.query('UPDATE usuario SET nome = $1, login = $2, perfil = $3 WHERE id = $4', [nome, login, perfil, id]);
      if (senha) await c.query('UPDATE usuario SET senha_hash = $1 WHERE id = $2', [await bcrypt.hash(senha, 10), id]);
      await vincularMedico(c, id, perfil, req.body.medico_id ?? atual.medico_id);
    });
    res.json(await buscar(id));
  })
);

// A2 – Desativar ou reativar (RN10: usuários não são excluídos)
router.patch(
  '/:id/situacao',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    if (typeof req.body.ativo !== 'boolean') throw new ErroHttp(400, 'Informe se o usuário fica ativo ou não.');
    if (id === req.usuario.id && !req.body.ativo) throw new ErroHttp(400, 'Você não pode desativar a própria conta.');
    await buscar(id);
    await db.query('UPDATE usuario SET ativo = $1 WHERE id = $2', [req.body.ativo, id]);
    res.json(await buscar(id));
  })
);

module.exports = router;
