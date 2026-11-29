// Regras de horários: gera os horários de consulta a partir das faixas de atendimento
// (HorarioAtendimento.gerarHorarios) e calcula os horários livres (Medico.horariosLivres).
const db = require('./db');
const { paraMinutos, deMinutos, diaDaSemana, hojeLocal, minutosAgora } = require('./util');

// Divide uma faixa em horários de consulta: 08:00–10:00 com 30 min -> 08:00, 08:30, 09:00, 09:30
function gerarHorarios(faixa) {
  const lista = [];
  const fim = paraMinutos(faixa.hora_fim);
  for (let t = paraMinutos(faixa.hora_inicio); t + faixa.duracao_min <= fim; t += faixa.duracao_min) {
    lista.push(deMinutos(t));
  }
  return lista;
}

// Todos os horários de consulta do médico na data, com indicação de livre/ocupado.
// "ignorarConsultaId" é usado na remarcação, para não contar a própria consulta como ocupada.
async function horariosDoDia(medicoId, data, { ignorarConsultaId = 0, cliente = db } = {}) {
  const faixas = await cliente.query(
    `SELECT hora_inicio, hora_fim, duracao_min FROM horario_atendimento
      WHERE medico_id = $1 AND dia_semana = $2 ORDER BY hora_inicio`,
    [medicoId, diaDaSemana(data)]
  );
  const ocupados = await cliente.query(
    `SELECT to_char(hora, 'HH24:MI') AS hora FROM consulta
      WHERE medico_id = $1 AND data = $2 AND situacao <> 'CANCELADA' AND id <> $3`,
    [medicoId, data, ignorarConsultaId]
  );
  const ocupadosSet = new Set(ocupados.rows.map((r) => r.hora));

  const hoje = hojeLocal();
  const agora = minutosAgora();
  const horarios = [];
  for (const faixa of faixas.rows) {
    for (const hora of gerarHorarios(faixa)) {
      const passado = data < hoje || (data === hoje && paraMinutos(hora) <= agora);
      horarios.push({ hora, livre: !passado && !ocupadosSet.has(hora), passado });
    }
  }
  return horarios.sort((a, b) => a.hora.localeCompare(b.hora));
}

// Verifica se existe consulta não cancelada de hoje em diante que dependa da faixa (RN06).
async function consultasFuturasNaFaixa(faixa, cliente = db) {
  const r = await cliente.query(
    `SELECT COUNT(*)::int AS total FROM consulta
      WHERE medico_id = $1 AND situacao IN ('AGENDADA','CONFIRMADA')
        AND data >= CURRENT_DATE AND EXTRACT(DOW FROM data) = $2
        AND hora >= $3 AND hora < $4`,
    [faixa.medico_id, faixa.dia_semana, faixa.hora_inicio, faixa.hora_fim]
  );
  return r.rows[0].total;
}

module.exports = { gerarHorarios, horariosDoDia, consultasFuturasNaFaixa };
