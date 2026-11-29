// UC-3 – Gerenciar médicos e especialidades
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Aviso, Cabecalho, Modal, Vazio } from '../components/ui';

export default function Medicos() {
  const [medicos, setMedicos] = useState(null);
  const [especialidades, setEspecialidades] = useState([]);
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregar = () =>
    Promise.all([api.get('/medicos'), api.get('/especialidades')])
      .then(([m, e]) => {
        setMedicos(m);
        setEspecialidades(e);
      })
      .catch((e) => setErro(e.message));

  useEffect(() => {
    carregar();
  }, []);

  async function alternar(m) {
    const acao = m.ativo ? 'desativar' : 'reativar';
    if (m.ativo && !window.confirm(`Desativar ${m.nome}? Ele deixa de aparecer para novos agendamentos, mas o histórico é mantido.`))
      return;
    try {
      await api.patch(`/medicos/${m.id}/situacao`, { ativo: !m.ativo });
      setSucesso(`${m.nome}: cadastro ${acao === 'desativar' ? 'desativado' : 'reativado'}.`);
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <>
      <Cabecalho titulo="Médicos e especialidades" descricao="Cadastre os médicos da clínica e suas especialidades.">
        <button className="botao" onClick={() => setEditando({})}>
          + Novo médico
        </button>
      </Cabecalho>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <Aviso tipo="sucesso" onFechar={() => setSucesso('')}>
        {sucesso}
      </Aviso>

      <div className="duas-colunas">
        <section>
          {medicos === null ? (
            <p className="dica">Carregando…</p>
          ) : medicos.length === 0 ? (
            <Vazio>Nenhum médico cadastrado.</Vazio>
          ) : (
            <div className="tabela-container">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Médico</th>
                    <th>CRM</th>
                    <th>Especialidades</th>
                    <th>Situação</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {medicos.map((m) => (
                    <tr key={m.id} className={m.ativo ? '' : 'inativo'}>
                      <td data-rotulo="Médico">
                        <strong>{m.nome}</strong>
                        {m.usuario_login && <small className="sub">login: {m.usuario_login}</small>}
                      </td>
                      <td data-rotulo="CRM">{m.crm}</td>
                      <td data-rotulo="Especialidades">
                        <div className="chips">
                          {m.especialidades.map((e) => (
                            <span key={e.id} className="chip">
                              {e.nome}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td data-rotulo="Situação">
                        <span className={`selo ${m.ativo ? 'selo-confirmada' : 'selo-cancelada'}`}>
                          {m.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="acoes-tabela">
                        <button className="botao fantasma pequeno" onClick={() => setEditando(m)}>
                          Editar
                        </button>
                        <button className={`botao pequeno ${m.ativo ? 'perigo' : 'fantasma'}`} onClick={() => alternar(m)}>
                          {m.ativo ? 'Desativar' : 'Reativar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <Especialidades lista={especialidades} onMudou={carregar} />
      </div>

      {editando && (
        <Modal titulo={editando.id ? 'Editar médico' : 'Novo médico'} onFechar={() => setEditando(null)}>
          <FormMedico
            medico={editando.id ? editando : null}
            especialidades={especialidades}
            onEspecialidadeCriada={carregar}
            onCancelar={() => setEditando(null)}
            onSalvo={(m) => {
              setSucesso(`${m.nome} ${editando.id ? 'atualizado' : 'cadastrado'}.`);
              setEditando(null);
              carregar();
            }}
          />
        </Modal>
      )}
    </>
  );
}

function FormMedico({ medico, especialidades, onSalvo, onCancelar, onEspecialidadeCriada }) {
  const [nome, setNome] = useState(medico?.nome || '');
  const [crm, setCrm] = useState(medico?.crm || '');
  const [selecionadas, setSelecionadas] = useState(medico?.especialidades.map((e) => e.id) || []);
  const [novaEsp, setNovaEsp] = useState('');
  const [erro, setErro] = useState('');

  const alternar = (id) =>
    setSelecionadas((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  // A1 – cadastrar nova especialidade sem sair do formulário
  async function criarEspecialidade() {
    if (!novaEsp.trim()) return;
    setErro('');
    try {
      const e = await api.post('/especialidades', { nome: novaEsp });
      setSelecionadas((s) => [...s, e.id]);
      setNovaEsp('');
      onEspecialidadeCriada();
    } catch (e) {
      setErro(e.message);
    }
  }

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    try {
      const corpo = { nome, crm, especialidades: selecionadas };
      onSalvo(medico ? await api.put(`/medicos/${medico.id}`, corpo) : await api.post('/medicos', corpo));
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <form className="formulario" onSubmit={salvar}>
      <Aviso>{erro}</Aviso>
      <div className="linha">
        <label>
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus maxLength={100} />
        </label>
        <label>
          CRM
          <input value={crm} onChange={(e) => setCrm(e.target.value)} required placeholder="12345-RN" maxLength={20} />
        </label>
      </div>
      <fieldset>
        <legend>Especialidades (ao menos uma)</legend>
        <div className="opcoes">
          {especialidades.map((e) => (
            <label key={e.id} className="opcao">
              <input type="checkbox" checked={selecionadas.includes(e.id)} onChange={() => alternar(e.id)} />
              {e.nome}
            </label>
          ))}
        </div>
        <div className="busca-linha">
          <input
            placeholder="Nova especialidade…"
            value={novaEsp}
            onChange={(e) => setNovaEsp(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                criarEspecialidade();
              }
            }}
            aria-label="Nova especialidade"
          />
          <button type="button" className="botao fantasma" onClick={criarEspecialidade}>
            Adicionar
          </button>
        </div>
      </fieldset>
      <div className="acoes-form">
        <button type="button" className="botao fantasma" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="botao">Salvar médico</button>
      </div>
    </form>
  );
}

function Especialidades({ lista, onMudou }) {
  const [nome, setNome] = useState('');
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState('');

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    try {
      if (editando) await api.put(`/especialidades/${editando.id}`, { nome });
      else await api.post('/especialidades', { nome });
      setNome('');
      setEditando(null);
      onMudou();
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <section className="cartao">
      <h2>Especialidades</h2>
      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <form className="busca-linha" onSubmit={salvar}>
        <input
          placeholder={editando ? 'Novo nome…' : 'Nome da especialidade…'}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
          aria-label="Nome da especialidade"
        />
        <button className="botao">{editando ? 'Salvar' : 'Adicionar'}</button>
        {editando && (
          <button
            type="button"
            className="botao fantasma"
            onClick={() => {
              setEditando(null);
              setNome('');
            }}
          >
            Cancelar
          </button>
        )}
      </form>
      <ul className="lista-simples">
        {lista.map((e) => (
          <li key={e.id}>
            <span>
              {e.nome} <small className="sub-inline">· {e.total_medicos} médico(s)</small>
            </span>
            <button
              className="link"
              onClick={() => {
                setEditando(e);
                setNome(e.nome);
              }}
            >
              Renomear
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
