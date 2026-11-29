// Componentes pequenos reutilizados pelas telas.
import { useEffect, useState } from 'react';
import { api } from '../api';
import { SITUACOES } from '../formato';

export function Cabecalho({ titulo, descricao, children }) {
  return (
    <div className="cabecalho">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p className="descricao">{descricao}</p>}
      </div>
      {children && <div className="cabecalho-acoes">{children}</div>}
    </div>
  );
}

export function Aviso({ tipo = 'erro', children, onFechar }) {
  if (!children) return null;
  return (
    <div className={`aviso aviso-${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onFechar && (
        <button className="aviso-fechar" onClick={onFechar} aria-label="Fechar aviso">
          ×
        </button>
      )}
    </div>
  );
}

export function Situacao({ valor }) {
  return <span className={`selo selo-${valor.toLowerCase()}`}>{SITUACOES[valor]}</span>;
}

export function Modal({ titulo, onFechar, children, largo }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onFechar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);

  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className={`modal ${largo ? 'modal-largo' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-topo">
          <h2>{titulo}</h2>
          <button className="aviso-fechar" onClick={onFechar} aria-label="Fechar">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Vazio({ children }) {
  return <div className="vazio">{children}</div>;
}

// Grade com os horários do médico na data: livres clicáveis, ocupados/passados desabilitados (UC-5, passo 3).
export function SeletorHorario({ medicoId, data, valor, onChange, ignorarConsulta, recarregar = 0 }) {
  const [horarios, setHorarios] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!medicoId || !data) {
      setHorarios(null);
      return;
    }
    let ativo = true;
    setHorarios(null);
    setErro('');
    api
      .get(`/medicos/${medicoId}/horarios-livres`, { data, ignorar_consulta: ignorarConsulta })
      .then((h) => ativo && setHorarios(h))
      .catch((e) => ativo && setErro(e.message));
    return () => {
      ativo = false;
    };
  }, [medicoId, data, ignorarConsulta, recarregar]);

  if (!medicoId || !data) return <p className="dica">Escolha o médico e a data para ver os horários.</p>;
  if (erro) return <Aviso>{erro}</Aviso>;
  if (!horarios) return <p className="dica">Carregando horários…</p>;
  if (!horarios.length) return <Vazio>O médico não atende neste dia da semana.</Vazio>;

  const livres = horarios.filter((h) => h.livre).length;
  return (
    <div>
      <p className="dica">
        {livres ? `${livres} horário(s) livre(s).` : 'Nenhum horário livre nesta data.'} Horários riscados já estão
        ocupados ou passaram.
      </p>
      <div className="grade-horarios">
        {horarios.map((h) => (
          <button
            type="button"
            key={h.hora}
            disabled={!h.livre}
            className={`horario ${valor === h.hora ? 'selecionado' : ''}`}
            onClick={() => onChange(h.hora)}
            aria-pressed={valor === h.hora}
          >
            {h.hora}
          </button>
        ))}
      </div>
    </div>
  );
}
