// UC-7 – Gerenciar usuários e perfis
import { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { PERFIS } from '../formato';
import { Aviso, Cabecalho, Modal } from '../components/ui';

export default function Usuarios() {
  const { usuario: eu } = useAuth();
  const [usuarios, setUsuarios] = useState(null);
  const [medicos, setMedicos] = useState([]);
  const [editando, setEditando] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregar = () =>
    Promise.all([api.get('/usuarios'), api.get('/medicos')])
      .then(([u, m]) => {
        setUsuarios(u);
        setMedicos(m);
      })
      .catch((e) => setErro(e.message));

  useEffect(() => {
    carregar();
  }, []);

  // A2 – desativar/reativar (RN10: não há exclusão)
  async function alternar(u) {
    if (u.ativo && !window.confirm(`Desativar ${u.nome}? Ele não conseguirá mais entrar no sistema.`)) return;
    setErro('');
    try {
      await api.patch(`/usuarios/${u.id}/situacao`, { ativo: !u.ativo });
      setSucesso(`${u.nome}: acesso ${u.ativo ? 'desativado' : 'reativado'}.`);
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  return (
    <>
      <Cabecalho titulo="Usuários" descricao="Contas de acesso e perfis. Usuários não são excluídos, apenas desativados.">
        <button className="botao" onClick={() => setEditando({})}>
          + Novo usuário
        </button>
      </Cabecalho>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <Aviso tipo="sucesso" onFechar={() => setSucesso('')}>
        {sucesso}
      </Aviso>

      {usuarios === null ? (
        <p className="dica">Carregando…</p>
      ) : (
        <div className="tabela-container">
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Login</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className={u.ativo ? '' : 'inativo'}>
                  <td data-rotulo="Nome">
                    <strong>{u.nome}</strong>
                    {u.medico_nome && <small className="sub">médico: {u.medico_nome}</small>}
                  </td>
                  <td data-rotulo="Login">{u.login}</td>
                  <td data-rotulo="Perfil">{PERFIS[u.perfil]}</td>
                  <td data-rotulo="Situação">
                    <span className={`selo ${u.ativo ? 'selo-confirmada' : 'selo-cancelada'}`}>
                      {u.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="acoes-tabela">
                    <button className="botao fantasma pequeno" onClick={() => setEditando(u)}>
                      Editar
                    </button>
                    {u.id !== eu.id && (
                      <button className={`botao pequeno ${u.ativo ? 'perigo' : 'fantasma'}`} onClick={() => alternar(u)}>
                        {u.ativo ? 'Desativar' : 'Reativar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editando && (
        <Modal titulo={editando.id ? 'Editar usuário' : 'Novo usuário'} onFechar={() => setEditando(null)}>
          <FormUsuario
            usuario={editando.id ? editando : null}
            medicos={medicos}
            onCancelar={() => setEditando(null)}
            onSalvo={(u) => {
              setSucesso(`Usuário ${u.login} ${editando.id ? 'atualizado' : 'criado'}.`);
              setEditando(null);
              carregar();
            }}
          />
        </Modal>
      )}
    </>
  );
}

function FormUsuario({ usuario, medicos, onSalvo, onCancelar }) {
  const [dados, setDados] = useState({
    nome: usuario?.nome || '',
    login: usuario?.login || '',
    senha: '',
    perfil: usuario?.perfil || 'RECEPCIONISTA',
    medico_id: usuario?.medico_id ? String(usuario.medico_id) : '',
  });
  const [erro, setErro] = useState('');
  const campo = (n) => (e) => setDados({ ...dados, [n]: e.target.value });

  // Médicos sem conta (ou o já vinculado a este usuário)
  const disponiveis = medicos.filter((m) => m.ativo && (!m.usuario_id || m.usuario_id === usuario?.id));

  function escolherMedico(id) {
    const m = medicos.find((x) => String(x.id) === id);
    setDados((d) => ({ ...d, medico_id: id, nome: d.nome || m?.nome || '' }));
  }

  async function salvar(e) {
    e.preventDefault();
    setErro('');
    const corpo = { ...dados, medico_id: dados.perfil === 'MEDICO' ? Number(dados.medico_id) || null : null };
    if (usuario && !corpo.senha) delete corpo.senha;
    try {
      onSalvo(usuario ? await api.put(`/usuarios/${usuario.id}`, corpo) : await api.post('/usuarios', corpo));
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <form className="formulario" onSubmit={salvar}>
      <Aviso>{erro}</Aviso>
      <label>
        Perfil
        <select value={dados.perfil} onChange={campo('perfil')}>
          {Object.entries(PERFIS).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      {dados.perfil === 'MEDICO' && (
        <label>
          Médico vinculado
          <select value={dados.medico_id} onChange={(e) => escolherMedico(e.target.value)} required>
            <option value="">Selecione o médico…</option>
            {disponiveis.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome} — CRM {m.crm}
              </option>
            ))}
          </select>
          <small className="dica">A conta verá somente a agenda deste médico.</small>
        </label>
      )}
      <label>
        Nome
        <input value={dados.nome} onChange={campo('nome')} required maxLength={100} />
      </label>
      <div className="linha">
        <label>
          Login
          <input value={dados.login} onChange={campo('login')} required maxLength={100} autoComplete="off" />
        </label>
        <label>
          {usuario ? 'Nova senha (opcional)' : 'Senha inicial'}
          <input
            type="password"
            value={dados.senha}
            onChange={campo('senha')}
            required={!usuario}
            minLength={6}
            autoComplete="new-password"
          />
        </label>
      </div>
      <div className="acoes-form">
        <button type="button" className="botao fantasma" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="botao">Salvar usuário</button>
      </div>
    </form>
  );
}
