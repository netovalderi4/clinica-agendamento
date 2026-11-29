// Recria o banco de dados do zero: apaga, cria, executa o schema.sql e insere os dados fictícios.
// Uso: npm run db:setup            (banco definido em DB_NAME no .env)
//      npm run db:setup -- --sem-seed   (somente as tabelas, sem dados)
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const config = require('../src/config');
const { seed } = require('./seed');

async function recriarBanco(nome, { comSeed = true, silencioso = false } = {}) {
  const log = silencioso ? () => {} : console.log;
  if (!/^[a-z_][a-z0-9_]*$/.test(nome)) throw new Error(`Nome de banco inválido: ${nome}`);

  const admin = new Client({ ...config.db, database: 'postgres' });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${nome} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${nome} ENCODING 'UTF8'`);
  await admin.end();
  log(`Banco "${nome}" criado.`);

  const db = new Client({ ...config.db, database: nome });
  await db.connect();
  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  log('Tabelas criadas a partir de db/schema.sql.');
  if (comSeed) {
    await seed(db);
    log('Dados fictícios inseridos.');
  }
  await db.end();
}

module.exports = { recriarBanco };

if (require.main === module) {
  recriarBanco(config.db.database, { comSeed: !process.argv.includes('--sem-seed') })
    .then(() => console.log('Pronto!'))
    .catch((err) => {
      console.error('Erro ao preparar o banco:', err.message);
      process.exit(1);
    });
}
