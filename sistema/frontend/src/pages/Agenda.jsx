// UC-6 Consultar agenda + UC-8 Remarcar/cancelar + UC-9 Atualizar situação
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { cpfBR, dataBR, dataExtenso, hoje, somarDias } from '../formato';
import { Aviso, Cabecalho, Modal, SeletorHorario, Situacao, Vazio } from '../components/ui';

export default function Agenda() {
  const { usuario } = useAuth();
  const ehMedico = usuario.perfil === 'MEDICO';
  const [data, setData] = useState(hoje());
  const [medicoId, setMedicoId] = useState('');
  const [medicos, setMedicos] = useState([]);
  const [consultas, setConsultas] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [remarcando, setRemarcando] = useState(null);

  useEffect(() => {
    if (!ehMedico) api.get('/medicos').then(setMedicos).catch((e) => setErro(e.message));
  }, [ehMedico]);

  // Só a resposta do pedido mais recente vale: ao trocar de data rápido, uma resposta
  // antiga que chegue atrasada não pode sobrescrever a agenda do dia escolhido.
  const ultimoPedido = useRef(0);
  const carregar = useCallback(() => {
    const pedido = ++ultimoPedido.current;
    setErro('');
    api
      .get('/consultas/agenda', { data, medico_id: medicoId })
      .then((r) => pedido === ultimoPedido.current && setConsultas(r))
      .catch((e) => {
        if (pedido !== ultimoPedido.current) return;
        setErro(e.message);
        setConsultas([]);
      });
  }, [data, medicoId]);

  useEffect(carregar, [carregar]);

  async function mudarSituacao(c, situacao, pergunta) {
    if (pergunta && !window.confirm(pergunta)) return;
    setErro('');
    setSucesso('');
    try {
      await api.patch(`/consultas/${c.id}/situacao`, { situacao });
      setSucesso(`Consulta de ${c.paciente_nome} (${c.hora}) atualizada.`);
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  const ativas = consultas?.filter((c) => c.situacao !== 'CANCELADA').length ?? 0;

  return (
    <>
      <Cabecalho
        titulo={ehMedico ? 'Minha agenda' : 'Agenda'}
        descricao={ehMedico ? 'Consultas marcadas para você.' : 'Consultas por dia e por médico.'}
      >
        {!ehMedico && (
          <Link to="/agendar" className="botao">
            + Agendar consulta
          </Link>
        )}
      </Cabecalho>

      <div className="filtros">
        <div className="navegar-data">
          <button className="botao fantasma" onClick={() => setData(somarDias(data, -1))} aria-label="Dia anterior">
            ‹
          </button>
          <input type="date" value={data} onChange={(e) => e.target.value && setData(e.target.value)} aria-label="Data" />
          <button className="botao fantasma" onClick={() => setData(somarDias(data, 1))} aria-label="Próximo dia">
            ›
          </button>
          {data !== hoje() && (
            <button className="botao fantasma" onClick={() => setData(hoje())}>
              Hoje
            </button>
          )}
        </div>
        {!ehMedico && (
          <select value={medicoId} onChange={(e) => setMedicoId(e.target.value)} aria-label="Médico">
            <option value="">Todos os médicos</option>
            {medicos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
                {!m.ativo ? ' (inativo)' : ''}
              </option>
            ))}
          </select>
        )}
      </div>

      <p className="data-extenso">
        {dataExtenso(data)}
        {consultas && <span> · {ativas} consulta(s) ativa(s)</span>}
      </p>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <Aviso tipo="sucesso" onFechar={() => setSucesso('')}>
        {sucesso}
      </Aviso>

      {consultas === null ? (
        <p className="dica">Carregando…</p>
      ) : consultas.length === 0 ? (
        <Vazio>Não há consultas para os filtros selecionados.</Vazio>
      ) : (
        <ul className="lista-consultas">
          {consultas.map((c) => (
            <li key={c.id} className={`consulta ${c.situacao === 'CANCELADA' ? 'cancelada' : ''}`}>
              <div className="consulta-hora">{c.hora}</div>
              <div className="consulta-info">
                <strong>{c.paciente_nome}</strong>
                <span>
                  📞 {c.paciente_telefone} · CPF {cpfBR(c.paciente_cpf)}
                </span>
                <span>
                  {!ehMedico && <>{c.medico_nome} · </>}
                  {c.especialidade_nome}
                </span>
                {c.observacao && <span className="observacao">“{c.observacao}”</span>}
              </div>
              <div className="consulta-acoes">
                <Situacao valor={c.situacao} />
                <div className="botoes">
                  {c.situacao === 'AGENDADA' && (
                    <button className="botao pequeno" onClick={() => mudarSituacao(c, 'CONFIRMADA')}>
                      Confirmar
                    </button>
                  )}
                  {c.situacao === 'CONFIRMADA' && (
                    <button className="botao pequeno" onClick={() => mudarSituacao(c, 'CONCLUIDA')}>
                      Concluir
                    </button>
                  )}
                  {!ehMedico && ['AGENDADA', 'CONFIRMADA'].includes(c.situacao) && (
                    <>
                      <button className="botao fantasma pequeno" onClick={() => setRemarcando(c)}>
                        Remarcar
                      </button>
                      <button
                        className="botao perigo pequeno"
                        onClick={() =>
                          mudarSituacao(c, 'CANCELADA', `Cancelar a consulta de ${c.paciente_nome} às ${c.hora}?`)
                        }
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {remarcando && (
        <Remarcar
          consulta={remarcando}
          onFechar={() => setRemarcando(null)}
          onRemarcada={(c) => {
            setRemarcando(null);
            setSucesso(`Consulta de ${c.paciente_nome} remarcada para ${dataBR(c.data)} às ${c.hora}.`);
            carregar();
          }}
        />
      )}
    </>
  );
}

// UC-8 – Remarcar: escolhe nova data e um horário livre do mesmo médico
function Remarcar({ consulta, onFechar, onRemarcada }) {
  const [data, setData] = useState(consulta.data < hoje() ? hoje() : consulta.data);
  const [hora, setHora] = useState('');
  const [erro, setErro] = useState('');
  const [recarregar, setRecarregar] = useState(0);

  async function confirmar() {
    setErro('');
    try {
      onRemarcada(await api.patch(`/consultas/${consulta.id}/remarcar`, { data, hora }));
    } catch (e) {
      setErro(e.message);
      setHora('');
      setRecarregar((n) => n + 1);
    }
  }

  return (
    <Modal titulo="Remarcar consulta" onFechar={onFechar}>
      <p className="dica">
        <strong>{consulta.paciente_nome}</strong> com {consulta.medico_nome} — atualmente em {dataBR(consulta.data)} às{' '}
        {consulta.hora}.
      </p>
      <Aviso>{erro}</Aviso>
      <label>
        Nova data
        <input
          type="date"
          value={data}
          min={hoje()}
          onChange={(e) => {
            setData(e.target.value);
            setHora('');
          }}
        />
      </label>
      <SeletorHorario
        medicoId={consulta.medico_id}
        data={data}
        valor={hora}
        onChange={setHora}
        ignorarConsulta={consulta.id}
        recarregar={recarregar}
      />
      <div className="acoes-form">
        <button className="botao fantasma" onClick={onFechar}>
          Voltar
        </button>
        <button className="botao" disabled={!hora} onClick={confirmar}>
          Confirmar remarcação
        </button>
      </div>
    </Modal>
  );
}
