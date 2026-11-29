// Contexto de autenticação: guarda o usuário logado e expõe entrar/sair (UC-1).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, salvarToken, tokenSalvo } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(Boolean(tokenSalvo()));

  // Sessão expirada: só limpa o navegador
  const limpar = useCallback(() => {
    salvarToken(null);
    setUsuario(null);
  }, []);

  // A1 – Sair: invalida o token no servidor e volta para o login
  const sair = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* se a API estiver fora do ar, ainda assim sai do sistema */
    }
    limpar();
  }, [limpar]);

  // Ao abrir a página, recupera a sessão salva
  useEffect(() => {
    if (!tokenSalvo()) return;
    api
      .get('/auth/eu')
      .then(setUsuario)
      .catch(() => salvarToken(null))
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => {
    window.addEventListener('clinica:sessao-expirada', limpar);
    return () => window.removeEventListener('clinica:sessao-expirada', limpar);
  }, [limpar]);

  const entrar = async (login, senha) => {
    const r = await api.post('/auth/login', { login, senha });
    salvarToken(r.token);
    setUsuario(r.usuario);
    return r.usuario;
  };

  return <AuthContext.Provider value={{ usuario, carregando, entrar, sair }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Página inicial de cada perfil
export function paginaInicial(perfil) {
  return { ADMINISTRADOR: '/medicos', RECEPCIONISTA: '/agenda', MEDICO: '/agenda' }[perfil] || '/login';
}
