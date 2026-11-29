const app = require('./app');
const config = require('./config');
const { pool } = require('./db');

pool
  .query('SELECT 1')
  .then(() => {
    app.listen(config.port, () => {
      console.log(`API da clínica rodando em http://localhost:${config.port}/api`);
    });
  })
  .catch((err) => {
    console.error('Não foi possível conectar ao PostgreSQL:', err.message);
    console.error('Confira o arquivo backend/.env e se o banco foi criado com "npm run db:setup".');
    process.exit(1);
  });
