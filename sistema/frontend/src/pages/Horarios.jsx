// UC-4 – Gerenciar horários de atendimento
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { DIAS_SEMANA } from '../formato';
import { Aviso, Cabecalho, Modal, Vazio } from '../components/ui';

const VAZIO = { dia_semana: '1', hora_inicio: '08:00', hora_fim: '12:00', duracao_min: '30' };

export default function Horarios() {
  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState('');
  const [faixas, setFaixas] = useState(null);
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    api
      .get('/medicos', { ativos: 1 })
      .then((m) => {
        setMedicos(m);
        // pré-seleciona o primeiro médico só se o usuário ainda não escolheu nenhum
        if (m.length) setMedicoId((atual) => atual || String(m[0].id));
      })
      .catch((e) => setErro(e.message));
  }, []);

  // Só a resposta do último pedido vale: ao trocar de médico, as faixas de outro médico
  // que cheguem atrasadas não podem aparecer (o "Remover" agiria na faixa errada).
  const ultimoPedido = useRef(0);
  const carregar = () => {
    if (!medicoId) return;
    const pedido = ++ultimoPedido.current;
    api
      .get('/horarios', { medico_id: medicoId })
      .then((r) => pedido === ultimoPedido.current && setFaixas(r))
      .catch((e) => pedido === ultimoPedido.current && setErro(e.message));
  };
  useEffect(() => {
    setFaixas(null); // não mostra as faixas do médico anterior enquanto carrega
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [medicoId]);

  async function remover(f) {
    if (!window.confirm(`Remover a faixa de ${DIAS_SEMANA[f.dia_semana]}, ${f.hora_inicio}–${f.hora_fim}?`)) return;
    setErro('');
    try {
      await api.del(`/horarios/${f.id}`);
      setSucesso('Faixa removida.');
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  const medico = medicos.find((m) => String(m.id) === medicoId);
  const porDia = DIAS_SEMANA.map((nome, dia) => ({ nome, dia, faixas: (faixas || []).filter((f) => f.dia_semana === dia) }));

  return (
    <>
      <Cabecalho titulo="Horários de atendimento" descricao="Faixas semanais em que cada médico atende.">
        <button className="botao" disabled={!medicoId} onClick={() => setEditando({})}>
          + Nova faixa
        </button>
      </Cabecalho>

      <div className="filtros">
        <select value={medicoId} onChange={(e) => setMedicoId(e.target.value)} aria-label="Médico">
          {medicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </div>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <Aviso tipo="sucesso" onFechar={() => setSucesso('')}>
        {sucesso}
      </Aviso>

      {!medicos.length ? (
        <Vazio>Nenhum médico ativo cadastrado.</Vazio>
      ) : faixas === null ? (
        <p className="dica">Carregando…</p>
      ) : (
        <div className="semana">
          {porDia.map((d) => (
            <div key={d.dia} className={`dia ${d.faixas.length ? '' : 'sem-faixa'}`}>
              <h3>{d.nome}</h3>
              {d.faixas.length === 0 && <span className="dica">Não atende</span>}
              {d.faixas.map((f) => (
                <div key={f.id} className="faixa">
                  <strong>
                    {f.hora_inicio} – {f.hora_fim}
                  </strong>
                  <small>consultas de {f.duracao_min} min</small>
                  <div className="botoes">
                    <button className="link" onClick={() => setEditando(f)}>
                      Alterar
                    </button>
                    <button className="link perigo" onClick={() => remover(f)}>
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {editando && (
        <Modal
          titulo={`${editando.id ? 'Alterar' : 'Nova'} faixa — ${medico?.nome || ''}`}
          onFechar={() => setEditando(null)}
        >
          <FormFaixa
            faixa={editando.id ? editando : null}
            medicoId={medicoId}
            onCancelar={() => setEditando(null)}
            onSalvo={() => {
              setSucesso(editando.id ? 'Faixa alterada.' : 'Faixa cadastrada.');
              setEditando(null);
              carregar();
            }}
          />
        </Modal>
      )}
    </>
  );
}

function FormFaixa({ faixa, medicoId, onSalvo, onCancelar }) {
  const [dados, setDados] = useState(
    faixa
      ? { ...faixa, dia_semana: String(faixa.dia_semana), duracao_min: String(faixa.duracao_min) }
      : VAZIO
  );
  const [erro, setErro] = useState('');
  const campo = (n) => (e) => setDados({ ...dados, [n]: e.target.value });

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    const corpo = { ...dados, medico_id: medicoId, dia_semana: Number(dados.dia_semana), duracao_min: Number(dados.duracao_min) };
    try {
      if (faixa) await api.put(`/horarios/${faixa.id}`, corpo);
      else await api.post('/horarios', corpo);
      onSalvo();
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <form className="formulario" onSubmit={salvar}>
      <Aviso>{erro}</Aviso>
      <label>
        Dia da semana
        <select value={dados.dia_semana} onChange={campo('dia_semana')}>
          {DIAS_SEMANA.map((d, i) => (
            <option key={i} value={i}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <div className="linha">
        <label>
          Início
          <input type="time" value={dados.hora_inicio} onChange={campo('hora_inicio')} required />
        </label>
        <label>
          Fim
          <input type="time" value={dados.hora_fim} onChange={campo('hora_fim')} required />
        </label>
        <label>
          Duração (min)
          <input type="number" min="5" max="240" step="5" value={dados.duracao_min} onChange={campo('duracao_min')} required />
        </label>
      </div>
      <div className="acoes-form">
        <button type="button" className="botao fantasma" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="botao">Salvar faixa</button>
      </div>
    </form>
  );
}
