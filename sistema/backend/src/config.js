require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });

module.exports = {
  port: Number(process.env.PORT) || 3001,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'clinica',
  },
  jwtSecret: process.env.JWT_SECRET || 'chave-de-desenvolvimento',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
};
