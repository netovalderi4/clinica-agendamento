// UC-5 – Agendar consulta
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { cpfBR, dataBR, dataExtenso, hoje } from '../formato';
import { Aviso, Cabecalho, Modal, SeletorHorario } from '../components/ui';
import FormPaciente from '../components/FormPaciente';

export default function Agendar() {
  const [paciente, setPaciente] = useState(null);
  const [medicos, setMedicos] = useState([]);
  const [especialidades, setEspecialidades] = useState([]);
  const [especialidadeId, setEspecialidadeId] = useState('');
  const [medicoId, setMedicoId] = useState('');
  const [data, setData] = useState(hoje());
  const [hora, setHora] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [confirmada, setConfirmada] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    Promise.all([api.get('/medicos', { ativos: 1 }), api.get('/especialidades')])
      .then(([m, e]) => {
        setMedicos(m);
        setEspecialidades(e);
      })
      .catch((e) => setErro(e.message));
  }, []);

  const medico = medicos.find((m) => String(m.id) === String(medicoId));
  // Passo 2: especialidade filtra os médicos; A2: médico escolhido primeiro limita as especialidades
  const medicosFiltrados = useMemo(
    () =>
      especialidadeId
        ? medicos.filter((m) => m.especialidades.some((e) => String(e.id) === String(especialidadeId)))
        : medicos,
    [medicos, especialidadeId]
  );
  const especialidadesFiltradas = medico
    ? medico.especialidades
    : especialidades.filter((e) => e.total_medicos > 0);

  function escolherMedico(id) {
    setMedicoId(id);
    setHora('');
    const m = medicos.find((x) => String(x.id) === String(id));
    if (m && !m.especialidades.some((e) => String(e.id) === String(especialidadeId))) {
      setEspecialidadeId(m.especialidades.length === 1 ? String(m.especialidades[0].id) : '');
    }
  }

  function novoAgendamento() {
    setConfirmada(null);
    setPaciente(null);
    setHora('');
    setObservacao('');
  }

  async function confirmar() {
    setErro('');
    setSalvando(true);
    try {
      const c = await api.post('/consultas', {
        paciente_id: paciente.id,
        medico_id: medicoId,
        especialidade_id: especialidadeId,
        data,
        hora,
        observacao,
      });
      setConfirmada(c);
    } catch (e) {
      // E1: horário ocupado por outro usuário no mesmo instante -> recarrega a grade
      setErro(e.message);
      setHora('');
      setRecarregar((n) => n + 1);
    } finally {
      setSalvando(false);
    }
  }

  if (confirmada) {
    return (
      <>
        <Cabecalho titulo="Agendar consulta" />
        <div className="cartao confirmacao">
          <div className="confirmacao-icone">✓</div>
          <h2>Consulta agendada!</h2>
          <dl>
            <dt>Paciente</dt>
            <dd>{confirmada.paciente_nome}</dd>
            <dt>Médico</dt>
            <dd>
              {confirmada.medico_nome} · {confirmada.especialidade_nome}
            </dd>
            <dt>Data e hora</dt>
            <dd>
              {dataBR(confirmada.data)} às {confirmada.hora}
            </dd>
            <dt>Situação</dt>
            <dd>Agendada</dd>
          </dl>
          <div className="acoes-form centro">
            <Link to="/agenda" className="botao fantasma">
              Ver agenda
            </Link>
            <button className="botao" onClick={novoAgendamento}>
              Novo agendamento
            </button>
          </div>
        </div>
      </>
    );
  }

  const pronto = paciente && medicoId && especialidadeId && data && hora;

  return (
    <>
      <Cabecalho titulo="Agendar consulta" descricao="Somente horários livres do médico podem ser escolhidos." />
      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>

      <section className="cartao passo">
        <h2>
          <span className="numero">1</span> Paciente
        </h2>
        {paciente ? (
          <div className="selecionado-box">
            <div>
              <strong>{paciente.nome}</strong>
              <span>
                CPF {cpfBR(paciente.cpf)} · {paciente.telefone}
              </span>
            </div>
            <button className="botao fantasma pequeno" onClick={() => setPaciente(null)}>
              Trocar
            </button>
          </div>
        ) : (
          <BuscaPaciente onEscolher={setPaciente} />
        )}
      </section>

      <section className="cartao passo">
        <h2>
          <span className="numero">2</span> Especialidade e médico
        </h2>
        <div className="linha">
          <label>
            Especialidade
            <select
              value={especialidadeId}
              onChange={(e) => {
                setEspecialidadeId(e.target.value);
                if (!medico) setHora('');
              }}
            >
              <option value="">Selecione…</option>
              {especialidadesFiltradas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </select>
          </label>
          <label>
            Médico
            <select value={medicoId} onChange={(e) => escolherMedico(e.target.value)}>
              <option value="">Selecione…</option>
              {medicosFiltrados.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome} — CRM {m.crm}
                </option>
              ))}
            </select>
          </label>
        </div>
        {medico && (
          <button
            className="link"
            onClick={() => {
              setMedicoId('');
              setHora('');
            }}
          >
            Limpar médico
          </button>
        )}
      </section>

      <section className="cartao passo">
        <h2>
          <span className="numero">3</span> Data e horário
        </h2>
        <label className="campo-curto">
          Data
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
        {data && <p className="data-extenso">{dataExtenso(data)}</p>}
        <SeletorHorario medicoId={medicoId} data={data} valor={hora} onChange={setHora} recarregar={recarregar} />
        <label>
          Observação (opcional)
          <input value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={300} />
        </label>
      </section>

      <div className="barra-confirmar">
        <span>
          {pronto
            ? `${paciente.nome} · ${medico.nome} · ${dataBR(data)} às ${hora}`
            : 'Preencha paciente, especialidade, médico e horário.'}
        </span>
        <button className="botao" disabled={!pronto || salvando} onClick={confirmar}>
          {salvando ? 'Agendando…' : 'Confirmar agendamento'}
        </button>
      </div>
    </>
  );
}

// Passo 1: pesquisa por nome, CPF ou telefone. A1: se não encontrar, cadastra (extend → UC-2).
function BuscaPaciente({ onEscolher }) {
  const [busca, setBusca] = useState('');
  const [resultado, setResultado] = useState(null);
  const [novo, setNovo] = useState(false);

  useEffect(() => {
    if (busca.trim().length < 2) {
      setResultado(null);
      return;
    }
    let valido = true; // descarta respostas de pesquisas já substituídas
    const t = setTimeout(
      () =>
        api
          .get('/pacientes', { busca })
          .then((r) => valido && setResultado(r))
          .catch(() => valido && setResultado([])),
      250
    );
    return () => {
      valido = false;
      clearTimeout(t);
    };
  }, [busca]);

  return (
    <>
      <div className="busca-linha">
        <input
          type="search"
          placeholder="Pesquisar por nome, CPF ou telefone…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Pesquisar paciente"
        />
        <button className="botao fantasma" onClick={() => setNovo(true)}>
          + Novo paciente
        </button>
      </div>
      {resultado && (
        <ul className="resultados">
          {resultado.length === 0 && <li className="dica">Nenhum paciente encontrado. Cadastre um novo paciente.</li>}
          {resultado.map((p) => (
            <li key={p.id}>
              <button onClick={() => onEscolher(p)}>
                <strong>{p.nome}</strong>
                <span>
                  CPF {cpfBR(p.cpf)} · {p.telefone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {novo && (
        <Modal titulo="Novo paciente" onFechar={() => setNovo(false)}>
          <FormPaciente
            onCancelar={() => setNovo(false)}
            onSalvo={(p) => {
              setNovo(false);
              onEscolher(p);
            }}
          />
        </Modal>
      )}
    </>
  );
}
