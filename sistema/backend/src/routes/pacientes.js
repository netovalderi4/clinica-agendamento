// UC-2 – Gerenciar pacientes (Recepcionista)
const router = require('express').Router();
const db = require('../db');
const { autenticar, permitir } = require('../auth');
const { rota, texto, somenteDigitos, cpfValido, dataValida, hojeLocal, ErroHttp, idParam } = require('../util');

router.use(autenticar, permitir('RECEPCIONISTA'));

function validar(body) {
  const dados = {
    nome: texto(body.nome),
    cpf: somenteDigitos(body.cpf),
    telefone: texto(body.telefone),
    data_nascimento: texto(body.data_nascimento),
  };
  // E1 – dados obrigatórios
  if (!dados.nome || !dados.cpf || !dados.telefone || !dados.data_nascimento) {
    throw new ErroHttp(400, 'Preencha nome, CPF, telefone e data de nascimento.');
  }
  if (!cpfValido(dados.cpf)) throw new ErroHttp(400, 'CPF inválido.');
  if (somenteDigitos(dados.telefone).length < 10) throw new ErroHttp(400, 'Telefone inválido (informe DDD e número).');
  if (!dataValida(dados.data_nascimento) || dados.data_nascimento > hojeLocal()) {
    throw new ErroHttp(400, 'Data de nascimento inválida.');
  }
  return dados;
}

async function cpfEmUso(cpf, ignorarId = 0) {
  const r = await db.query('SELECT 1 FROM paciente WHERE cpf = $1 AND id <> $2', [cpf, ignorarId]);
  return r.rowCount > 0;
}

// Pesquisa por nome, CPF ou telefone
router.get(
  '/',
  rota(async (req, res) => {
    const busca = texto(req.query.busca);
    const digitos = somenteDigitos(busca);
    const r = await db.query(
      `SELECT id, nome, cpf, telefone, data_nascimento
         FROM paciente
        WHERE $1 = ''
           OR nome ILIKE '%' || $1 || '%'
           OR ($2 <> '' AND cpf LIKE $2 || '%')
           OR ($2 <> '' AND regexp_replace(telefone, '\\D', '', 'g') LIKE '%' || $2 || '%')
        ORDER BY nome
        LIMIT 100`,
      [busca, digitos.length >= 3 ? digitos : '']
    );
    res.json(r.rows);
  })
);

router.get(
  '/:id',
  rota(async (req, res) => {
    const r = await db.query('SELECT id, nome, cpf, telefone, data_nascimento FROM paciente WHERE id = $1', [
      idParam(req.params.id),
    ]);
    if (!r.rows[0]) throw new ErroHttp(404, 'Paciente não encontrado.');
    res.json(r.rows[0]);
  })
);

router.post(
  '/',
  rota(async (req, res) => {
    const p = validar(req.body);
    if (await cpfEmUso(p.cpf)) throw new ErroHttp(409, 'Já existe um paciente cadastrado com este CPF.'); // RN04
    const r = await db.query(
      `INSERT INTO paciente (nome, cpf, telefone, data_nascimento) VALUES ($1,$2,$3,$4)
       RETURNING id, nome, cpf, telefone, data_nascimento`,
      [p.nome, p.cpf, p.telefone, p.data_nascimento]
    );
    res.status(201).json(r.rows[0]);
  })
);

router.put(
  '/:id',
  rota(async (req, res) => {
    const id = idParam(req.params.id);
    const p = validar(req.body);
    if (await cpfEmUso(p.cpf, id)) throw new ErroHttp(409, 'Já existe um paciente cadastrado com este CPF.');
    const r = await db.query(
      `UPDATE paciente SET nome = $1, cpf = $2, telefone = $3, data_nascimento = $4 WHERE id = $5
       RETURNING id, nome, cpf, telefone, data_nascimento`,
      [p.nome, p.cpf, p.telefone, p.data_nascimento, id]
    );
    if (!r.rows[0]) throw new ErroHttp(404, 'Paciente não encontrado.');
    res.json(r.rows[0]);
  })
);

module.exports = router;
