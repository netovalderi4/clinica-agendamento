import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { PERFIS } from '../formato';

const MENU = [
  { para: '/agenda', texto: 'Agenda', icone: '📅', perfis: ['RECEPCIONISTA', 'MEDICO'] },
  { para: '/agendar', texto: 'Agendar consulta', icone: '➕', perfis: ['RECEPCIONISTA'] },
  { para: '/pacientes', texto: 'Pacientes', icone: '👤', perfis: ['RECEPCIONISTA'] },
  { para: '/medicos', texto: 'Médicos e especialidades', icone: '🩺', perfis: ['ADMINISTRADOR'] },
  { para: '/horarios', texto: 'Horários de atendimento', icone: '🕒', perfis: ['ADMINISTRADOR', 'RECEPCIONISTA'] },
  { para: '/usuarios', texto: 'Usuários', icone: '🔑', perfis: ['ADMINISTRADOR'] },
  { para: '/relatorios', texto: 'Relatórios', icone: '📊', perfis: ['ADMINISTRADOR'] },
];

export default function Layout() {
  const { usuario, sair } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);
  const local = useLocation();
  const itens = MENU.filter((i) => i.perfis.includes(usuario.perfil));
  const atual = itens.find((i) => local.pathname === i.para || local.pathname.startsWith(`${i.para}/`));

  return (
    <div className="app">
      <header className="topo">
        <button className="botao-menu" aria-label="Abrir menu" onClick={() => setMenuAberto(!menuAberto)}>
          ☰
        </button>
        <div className="marca">
          <span className="logo">✚</span>
          <span>Clínica</span>
        </div>
        <span className="topo-titulo">{atual?.texto}</span>
      </header>

      <nav className={`lateral ${menuAberto ? 'aberta' : ''}`} onClick={() => setMenuAberto(false)}>
        <div className="marca marca-lateral">
          <span className="logo">✚</span>
          <div>
            <strong>Clínica</strong>
            <small>Gestão e Agendamento</small>
          </div>
        </div>
        <ul>
          {itens.map((i) => (
            <li key={i.para}>
              <NavLink to={i.para}>
                <span aria-hidden="true">{i.icone}</span> {i.texto}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="usuario-logado">
          <div className="avatar">{usuario.nome.charAt(0)}</div>
          <div className="usuario-info">
            <strong>{usuario.nome}</strong>
            <small>{PERFIS[usuario.perfil]}</small>
          </div>
          <button className="botao fantasma pequeno" onClick={sair}>
            Sair
          </button>
        </div>
      </nav>
      {menuAberto && <div className="fundo-menu" onClick={() => setMenuAberto(false)} />}

      <main className="conteudo">
        <Outlet />
      </main>
    </div>
  );
}
