// UC-1 – Fazer login
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { gerarToken, autenticar, encerrarSessao } = require('../auth');
const { rota, texto, ErroHttp } = require('../util');

router.post(
  '/login',
  rota(async (req, res) => {
    const login = texto(req.body?.login);
    const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
    if (!login || !senha) throw new ErroHttp(400, 'Informe login e senha.');

    const r = await db.query(
      `SELECT u.id, u.nome, u.login, u.perfil, u.ativo, u.senha_hash, m.id AS medico_id
         FROM usuario u LEFT JOIN medico m ON m.usuario_id = u.id
        WHERE u.login = $1`,
      [login]
    );
    const u = r.rows[0];

    // E1: mensagem genérica, sem indicar se o erro foi no login ou na senha.
    if (!u || !(await bcrypt.compare(senha, u.senha_hash))) {
      throw new ErroHttp(401, 'Login ou senha inválidos.');
    }
    // E2: usuário desativado
    if (!u.ativo) throw new ErroHttp(403, 'Acesso bloqueado. Procure o administrador.');

    const { senha_hash, ativo, ...usuario } = u;
    res.json({ token: gerarToken(u), usuario });
  })
);

// Dados do usuário logado (usado pelo front-end ao recarregar a página)
router.get('/eu', autenticar, (req, res) => {
  const { ativo, ...usuario } = req.usuario;
  res.json(usuario);
});

// UC-1 A1 – Encerrar sessão: o token deixa de valer no servidor
router.post('/logout', autenticar, (req, res) => {
  encerrarSessao(req.token);
  res.status(204).end();
});

module.exports = router;
