import { Navigate, Route, Routes } from 'react-router-dom';
import { paginaInicial, useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Agenda from './pages/Agenda';
import Agendar from './pages/Agendar';
import Pacientes from './pages/Pacientes';
import Medicos from './pages/Medicos';
import Horarios from './pages/Horarios';
import Usuarios from './pages/Usuarios';
import Relatorios from './pages/Relatorios';

// Rotas liberadas por perfil (RN01). O back-end também valida cada chamada.
const ROTAS = [
  { caminho: '/agenda', elemento: <Agenda />, perfis: ['RECEPCIONISTA', 'MEDICO'] },
  { caminho: '/agendar', elemento: <Agendar />, perfis: ['RECEPCIONISTA'] },
  { caminho: '/pacientes', elemento: <Pacientes />, perfis: ['RECEPCIONISTA'] },
  { caminho: '/medicos', elemento: <Medicos />, perfis: ['ADMINISTRADOR'] },
  { caminho: '/horarios', elemento: <Horarios />, perfis: ['ADMINISTRADOR', 'RECEPCIONISTA'] },
  { caminho: '/usuarios', elemento: <Usuarios />, perfis: ['ADMINISTRADOR'] },
  { caminho: '/relatorios', elemento: <Relatorios />, perfis: ['ADMINISTRADOR'] },
];

export default function App() {
  const { usuario, carregando } = useAuth();

  if (carregando) return <div className="tela-cheia">Carregando…</div>;
  if (!usuario) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  const inicio = paginaInicial(usuario.perfil);
  return (
    <Routes>
      <Route element={<Layout />}>
        {ROTAS.filter((r) => r.perfis.includes(usuario.perfil)).map((r) => (
          <Route key={r.caminho} path={r.caminho} element={r.elemento} />
        ))}
        <Route path="*" element={<Navigate to={inicio} replace />} />
      </Route>
    </Routes>
  );
}
