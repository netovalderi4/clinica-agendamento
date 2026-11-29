const express = require('express');
const cors = require('cors');
const { ErroHttp } = require('./util');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/saude', (req, res) => res.json({ ok: true }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/usuarios', require('./routes/usuarios'));
app.use('/api/pacientes', require('./routes/pacientes'));
app.use('/api/especialidades', require('./routes/especialidades'));
app.use('/api/medicos', require('./routes/medicos'));
app.use('/api/horarios', require('./routes/horarios'));
app.use('/api/consultas', require('./routes/consultas'));
app.use('/api/relatorios', require('./routes/relatorios'));

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// Tratador central de erros
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof ErroHttp) return res.status(err.status).json({ erro: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });

  // Erros do PostgreSQL
  if (err.code === '23505') {
    if (err.constraint === 'ux_consulta_medico_horario') {
      return res.status(409).json({ erro: 'Este horário não está mais disponível. Escolha outro horário.' });
    }
    return res.status(409).json({ erro: 'Registro duplicado.' });
  }
  if (err.code === '23503') return res.status(409).json({ erro: 'Registro relacionado não encontrado ou em uso.' });
  if (err.code === '23514') return res.status(400).json({ erro: 'Dados inválidos.' });

  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

module.exports = app;
