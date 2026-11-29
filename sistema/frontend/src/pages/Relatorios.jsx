// UC-10 – Emitir relatórios básicos
import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { SITUACOES, dataBR, hoje } from '../formato';
import { Aviso, Cabecalho, Situacao, Vazio } from '../components/ui';

// Período padrão: mês atual inteiro (inclui as consultas futuras do mês)
function mesAtual() {
  const d = new Date();
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return { inicio: `${hoje().slice(0, 8)}01`, fim: `${hoje().slice(0, 8)}${String(ultimo).padStart(2, '0')}` };
}

export default function Relatorios() {
  const [filtros, setFiltros] = useState({ ...mesAtual(), medico_id: '', situacao: '' });
  const [medicos, setMedicos] = useState([]);
  const [rel, setRel] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api.get('/medicos').then(setMedicos).catch(() => {});
  }, []);

  // Guarda o período do relatório exibido; só a resposta do último pedido vale.
  const [periodo, setPeriodo] = useState(null);
  const ultimoPedido = useRef(0);

  async function gerar(e) {
    e?.preventDefault();
    const pedido = ++ultimoPedido.current;
    setErro('');
    try {
      const r = await api.get('/relatorios/consultas', filtros);
      if (pedido !== ultimoPedido.current) return;
      setRel(r);
      setPeriodo({ inicio: filtros.inicio, fim: filtros.fim });
    } catch (err) {
      if (pedido !== ultimoPedido.current) return;
      setErro(err.message);
      setRel(null);
    }
  }

  useEffect(() => {
    gerar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const campo = (n) => (e) => setFiltros({ ...filtros, [n]: e.target.value });

  return (
    <>
      <Cabecalho titulo="Relatórios" descricao="Consultas por período, por médico e por situação.">
        {rel && (
          <button className="botao fantasma" onClick={() => window.print()}>
            Imprimir
          </button>
        )}
      </Cabecalho>

      <form className="filtros cartao" onSubmit={gerar}>
        <label>
          De
          <input type="date" value={filtros.inicio} onChange={campo('inicio')} required />
        </label>
        <label>
          Até
          <input type="date" value={filtros.fim} onChange={campo('fim')} required />
        </label>
        <label>
          Médico
          <select value={filtros.medico_id} onChange={campo('medico_id')}>
            <option value="">Todos</option>
            {medicos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Situação
          <select value={filtros.situacao} onChange={campo('situacao')}>
            <option value="">Todas</option>
            {Object.entries(SITUACOES).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <button className="botao">Gerar relatório</button>
      </form>

      <Aviso onFechar={() => setErro('')}>{erro}</Aviso>

      {rel && periodo && (
        <>
          <p className="data-extenso">
            Período de {dataBR(periodo.inicio)} a {dataBR(periodo.fim)}
          </p>
          <div className="indicadores">
            <div className="indicador">
              <span>Total</span>
              <strong>{rel.total}</strong>
            </div>
            {Object.entries(rel.por_situacao).map(([s, n]) => (
              <div key={s} className={`indicador ind-${s.toLowerCase()}`}>
                <span>{SITUACOES[s]}</span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>

          {rel.total === 0 ? (
            <Vazio>Nenhuma consulta no período e filtros escolhidos.</Vazio>
          ) : (
            <>
              <h2 className="subtitulo">Por médico</h2>
              <div className="tabela-container">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Médico</th>
                      <th>Total</th>
                      <th>Concluídas</th>
                      <th>Canceladas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rel.por_medico.map((m) => (
                      <tr key={m.id}>
                        <td data-rotulo="Médico">{m.nome}</td>
                        <td data-rotulo="Total">{m.total}</td>
                        <td data-rotulo="Concluídas">{m.concluidas}</td>
                        <td data-rotulo="Canceladas">{m.canceladas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h2 className="subtitulo">Consultas</h2>
              <div className="tabela-container">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Hora</th>
                      <th>Paciente</th>
                      <th>Médico</th>
                      <th>Especialidade</th>
                      <th>Situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rel.consultas.map((c) => (
                      <tr key={c.id}>
                        <td data-rotulo="Data">{dataBR(c.data)}</td>
                        <td data-rotulo="Hora">{c.hora}</td>
                        <td data-rotulo="Paciente">{c.paciente_nome}</td>
                        <td data-rotulo="Médico">{c.medico_nome}</td>
                        <td data-rotulo="Especialidade">{c.especialidade_nome}</td>
                        <td data-rotulo="Situação">
                          <Situacao valor={c.situacao} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
