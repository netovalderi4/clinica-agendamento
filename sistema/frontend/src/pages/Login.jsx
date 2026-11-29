// UC-1 – Fazer login
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { paginaInicial, useAuth } from '../auth';
import { Aviso } from '../components/ui';

export default function Login() {
  const { entrar } = useAuth();
  const navegar = useNavigate();
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEntrando(true);
    try {
      const u = await entrar(login.trim(), senha);
      navegar(paginaInicial(u.perfil), { replace: true });
    } catch (err) {
      setErro(err.message);
      setEntrando(false);
    }
  }

  return (
    <div className="login-fundo">
      <form className="login-cartao" onSubmit={enviar}>
        <div className="login-marca">
          <span className="logo grande">✚</span>
          <h1>Clínica</h1>
          <p>Sistema de Gestão e Agendamento</p>
        </div>
        <Aviso>{erro}</Aviso>
        <label>
          Login
          <input value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required autoComplete="username" />
        </label>
        <label>
          Senha
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoComplete="current-password"
          />
        </label>
        <button className="botao largo" disabled={entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
