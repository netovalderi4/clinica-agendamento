// RNF01 / RN01: autenticação por token JWT e controle de acesso por perfil.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('./config');
const db = require('./db');
const { ErroHttp } = require('./util');

function gerarToken(usuario) {
  return jwt.sign({ id: usuario.id, perfil: usuario.perfil }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    jwtid: crypto.randomUUID(),
  });
}

// UC-1 A1 (Encerrar sessão): tokens de quem saiu ficam bloqueados até expirarem.
// A lista fica em memória: ao reiniciar a API ela é limpa (limitação aceitável para a execução local).
const encerrados = new Map(); // jti -> expiração (segundos)

function encerrarSessao(payload) {
  const agora = Date.now() / 1000;
  for (const [jti, exp] of encerrados) if (exp < agora) encerrados.delete(jti);
  if (payload.jti) encerrados.set(payload.jti, payload.exp);
}

// Exige token válido e usuário ainda ativo. Preenche req.usuario.
async function autenticar(req, res, next) {
  try {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new ErroHttp(401, 'Faça login para continuar.');

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new ErroHttp(401, 'Sessão expirada. Faça login novamente.');
    }
    if (encerrados.has(payload.jti)) throw new ErroHttp(401, 'Sessão encerrada. Faça login novamente.');

    const r = await db.query(
      `SELECT u.id, u.nome, u.login, u.perfil, u.ativo, m.id AS medico_id
         FROM usuario u LEFT JOIN medico m ON m.usuario_id = u.id
        WHERE u.id = $1`,
      [payload.id]
    );
    const usuario = r.rows[0];
    if (!usuario || !usuario.ativo) throw new ErroHttp(401, 'Acesso bloqueado. Procure o administrador.');

    req.usuario = usuario;
    req.token = payload;
    next();
  } catch (err) {
    next(err);
  }
}

// Libera a rota apenas para os perfis informados (RN01).
function permitir(...perfis) {
  return (req, res, next) => {
    if (!perfis.includes(req.usuario.perfil)) {
      return next(new ErroHttp(403, 'Seu perfil não tem permissão para esta função.'));
    }
    next();
  };
}

module.exports = { gerarToken, autenticar, permitir, encerrarSessao };
