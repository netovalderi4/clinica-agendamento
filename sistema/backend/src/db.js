const { Pool, types } = require('pg');
const config = require('./config');

// DATE (OID 1082) volta como texto 'AAAA-MM-DD', sem conversão de fuso horário.
types.setTypeParser(1082, (v) => v);

const pool = new Pool(config.db);

// Executa fn(client) dentro de uma transação (BEGIN/COMMIT, ROLLBACK em caso de erro).
async function transacao(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  transacao,
};
