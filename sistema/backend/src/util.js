// Utilitários compartilhados pelas rotas.

class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// Express 4 não captura erros de funções async: este wrapper repassa o erro para o tratador.
const rota = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const PERFIS = ['ADMINISTRADOR', 'RECEPCIONISTA', 'MEDICO'];
const SITUACOES = ['AGENDADA', 'CONFIRMADA', 'CANCELADA', 'CONCLUIDA'];

function texto(v) {
  return typeof v === 'string' ? v.trim() : '';
}

function somenteDigitos(v) {
  return String(v ?? '').replace(/\D/g, '');
}

// Validação dos dígitos verificadores do CPF.
function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (base.length + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calc(cpf.slice(0, 9)) === Number(cpf[9]) && calc(cpf.slice(0, 10)) === Number(cpf[10]);
}

function dataValida(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? '')) return false;
  const [a, m, d] = s.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function horaValida(s) {
  return /^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(s ?? '');
}

// "08:30" ou "08:30:00" -> minutos desde 00:00
function paraMinutos(h) {
  const [hh, mm] = h.split(':').map(Number);
  return hh * 60 + mm;
}

function deMinutos(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

// Data e hora locais do servidor
function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function minutosAgora() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

// Dia da semana (0 = domingo) de uma data 'AAAA-MM-DD'
function diaDaSemana(data) {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(a, m - 1, d).getDay();
}

function idParam(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new ErroHttp(400, 'Identificador inválido.');
  return n;
}

module.exports = {
  ErroHttp,
  rota,
  PERFIS,
  SITUACOES,
  texto,
  somenteDigitos,
  cpfValido,
  dataValida,
  horaValida,
  paraMinutos,
  deMinutos,
  hojeLocal,
  minutosAgora,
  diaDaSemana,
  idParam,
};
