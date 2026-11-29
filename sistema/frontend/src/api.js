// Cliente da API REST. Envia o token JWT e transforma respostas de erro em exceções com a mensagem da API.
const CHAVE_TOKEN = 'clinica.token';

export const tokenSalvo = () => {
  try {
    return localStorage.getItem(CHAVE_TOKEN);
  } catch {
    return null;
  }
};

export const salvarToken = (token) => {
  try {
    if (token) localStorage.setItem(CHAVE_TOKEN, token);
    else localStorage.removeItem(CHAVE_TOKEN);
  } catch {
    /* navegador sem armazenamento: a sessão dura até recarregar a página */
  }
};

async function chamar(metodo, caminho, corpo, params) {
  let url = `/api${caminho}`;
  if (params) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));
    if ([...q].length) url += `?${q}`;
  }
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenSalvo();
  if (token) headers.Authorization = `Bearer ${token}`;

  let resposta;
  try {
    resposta = await fetch(url, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique se a API está rodando.');
  }
  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    // Sessão inválida/expirada: avisa a aplicação para voltar ao login
    if (resposta.status === 401 && caminho !== '/auth/login') {
      window.dispatchEvent(new Event('clinica:sessao-expirada'));
    }
    const erro = new Error(dados.erro || 'Ocorreu um erro inesperado.');
    erro.status = resposta.status;
    throw erro;
  }
  return dados;
}

export const api = {
  get: (caminho, params) => chamar('GET', caminho, null, params),
  post: (caminho, corpo) => chamar('POST', caminho, corpo),
  put: (caminho, corpo) => chamar('PUT', caminho, corpo),
  patch: (caminho, corpo) => chamar('PATCH', caminho, corpo),
  del: (caminho) => chamar('DELETE', caminho),
};
