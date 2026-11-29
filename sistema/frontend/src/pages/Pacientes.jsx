// UC-2 – Gerenciar pacientes
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { cpfBR, dataBR, idade } from '../formato';
import { Aviso, Cabecalho, Modal, Situacao, Vazio } from '../components/ui';
import FormPaciente from '../components/FormPaciente';

export default function Pacientes() {
  const [busca, setBusca] = useState('');
  const [pacientes, setPacientes] = useState(null);
  const [editando, setEditando] = useState(null); // null = fechado, {} = novo, objeto = edição
  const [historico, setHistorico] = useState(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  // Só a resposta da pesquisa mais recente é exibida (evita resultado antigo chegando depois)
  const ultimaBusca = useRef(0);
  const carregar = (b = busca) => {
    const pedido = ++ultimaBusca.current;
    return api
      .get('/pacientes', { busca: b })
      .then((r) => pedido === ultimaBusca.current && setPacientes(r))
      .catch((e) => setErro(e.message));
  };

  useEffect(() => {
    const t = setTimeout(() => carregar(busca), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca]);

  return (
    <>
      <Cabecalho titulo="Pacientes" descricao="Cadastre, pesquise e atualize os dados dos pacientes.">
        <button className="botao" onClick={() => setEditando({})}>
          + Novo paciente
        </button>
      </Cabecalho>

      <div className="filtros">
        <input
          type="search"
          className="busca"
          placeholder="Pesquisar por nome, CPF ou telefone…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Pesquisar paciente"
        />
      </div>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>
      <Aviso tipo="sucesso" onFechar={() => setSucesso('')}>
        {sucesso}
      </Aviso>

      {pacientes === null ? (
        <p className="dica">Carregando…</p>
      ) : pacientes.length === 0 ? (
        <Vazio>Nenhum paciente encontrado.</Vazio>
      ) : (
        <div className="tabela-container">
          <table className="tabela">
            <thead>
              <tr>
                <th>Nome</th>
                <th>CPF</th>
                <th>Telefone</th>
                <th>Nascimento</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pacientes.map((p) => (
                <tr key={p.id}>
                  <td data-rotulo="Nome">
                    <strong>{p.nome}</strong>
                  </td>
                  <td data-rotulo="CPF">{cpfBR(p.cpf)}</td>
                  <td data-rotulo="Telefone">{p.telefone}</td>
                  <td data-rotulo="Nascimento">
                    {dataBR(p.data_nascimento)} ({idade(p.data_nascimento)} anos)
                  </td>
                  <td className="acoes-tabela">
                    <button className="botao fantasma pequeno" onClick={() => setHistorico(p)}>
                      Consultas
                    </button>
                    <button className="botao fantasma pequeno" onClick={() => setEditando(p)}>
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editando && (
        <Modal titulo={editando.id ? 'Editar paciente' : 'Novo paciente'} onFechar={() => setEditando(null)}>
          <FormPaciente
            paciente={editando.id ? editando : null}
            onCancelar={() => setEditando(null)}
            onSalvo={(p) => {
              setSucesso(`Paciente ${p.nome} ${editando.id ? 'atualizado' : 'cadastrado'}.`);
              setEditando(null);
              carregar();
            }}
          />
        </Modal>
      )}

      {historico && <Historico paciente={historico} onFechar={() => setHistorico(null)} />}
    </>
  );
}

function Historico({ paciente, onFechar }) {
  const [consultas, setConsultas] = useState(null);
  useEffect(() => {
    api.get('/consultas', { paciente_id: paciente.id }).then(setConsultas).catch(() => setConsultas([]));
  }, [paciente.id]);

  return (
    <Modal titulo={`Consultas de ${paciente.nome}`} onFechar={onFechar} largo>
      {consultas === null ? (
        <p className="dica">Carregando…</p>
      ) : consultas.length === 0 ? (
        <Vazio>Este paciente ainda não tem consultas.</Vazio>
      ) : (
        <ul className="lista-simples">
          {consultas.map((c) => (
            <li key={c.id}>
              <span>
                <strong>
                  {dataBR(c.data)} {c.hora}
                </strong>{' '}
                · {c.medico_nome} · {c.especialidade_nome}
              </span>
              <Situacao valor={c.situacao} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
