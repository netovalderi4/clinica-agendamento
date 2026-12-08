# Arquitetura do Sistema

Documento da **arquitetura mínima** do Sistema de Gestão e Agendamento para Clínica Médica (PEX0162 – Engenharia de Software, UFERSA 2026.2). Descreve as tecnologias, a organização das pastas, o fluxo básico de funcionamento e a responsabilidade de cada componente.

## 1. Visão geral

O sistema segue uma arquitetura **cliente-servidor em três camadas**:

| Camada | Tecnologia | Papel |
|---|---|---|
| Apresentação | React 18 + Vite + React Router | Telas usadas pela recepção, pelos médicos e pela administração |
| Aplicação | Node.js + Express (API REST) | Regras de negócio (RN01–RN12), autenticação e permissões |
| Dados | PostgreSQL | Armazenamento e garantia de integridade (chaves, `CHECK`, índice único) |

A comunicação entre o front-end e o back-end é feita por **HTTP + JSON**. A autenticação usa **token JWT** enviado no cabeçalho `Authorization: Bearer <token>`.

```mermaid
flowchart LR
    U["Usuário<br/>(Admin, Recepção, Médico)"] --> F

    subgraph F["Front-end – React + Vite (porta 5173)"]
        P["pages/*.jsx<br/>(telas)"] --> A["api.js<br/>(cliente HTTP)"]
        C["auth.jsx<br/>(sessão)"] --> A
    end

    A -- "HTTP/JSON + JWT<br/>/api/*" --> B

    subgraph B["Back-end – Node.js + Express (porta 3001)"]
        APP["app.js<br/>(registro de rotas e erros)"] --> AU["auth.js<br/>(autenticar / permitir)"]
        AU --> R["routes/*.js<br/>(um arquivo por caso de uso)"]
        R --> AG["agenda.js<br/>(horários livres)"]
        R --> DB["db.js<br/>(pool e transações)"]
        AG --> DB
    end

    DB -- "SQL" --> PG[("PostgreSQL<br/>banco clinica")]
```

## 2. Tecnologias e por que foram escolhidas

| Tecnologia | Uso no projeto | Justificativa |
|---|---|---|
| **React 18** | Interface em componentes (`pages/`, `components/`) | Reaproveitamento de componentes e atualização da tela sem recarregar |
| **Vite** | Servidor de desenvolvimento e build do front | Inicialização rápida; o *proxy* de `/api` evita configurar CORS no navegador |
| **React Router** | Navegação entre telas e bloqueio de rotas por perfil | Cada perfil só enxerga as telas que pode usar (RN01) |
| **Node.js + Express** | API REST | Mesma linguagem (JavaScript) no front e no back; Express é simples e muito usado no mercado |
| **PostgreSQL** | Banco relacional | Integridade forte: chaves estrangeiras, `CHECK` e índice único parcial (RN02) |
| **bcryptjs** | Hash das senhas | Senha nunca é guardada em texto puro (RN09) |
| **JWT (jsonwebtoken)** | Sessão do usuário | API sem estado: cada requisição traz o token com `id` e `perfil` |
| **node:test + supertest** | Testes da API e do banco | Testa as rotas de verdade, contra um banco de testes separado |
| **Playwright** | Testes de interface (e2e) | Simula o usuário no navegador, no computador e no celular |
| **Postman** | Testes manuais da API | Coleção pronta em `sistema/postman/` |

## 3. Estrutura de pastas

```
clinica-agendamento/
├── README.md
├── docs/
│   ├── ARQUITETURA.md          ← este documento
│   └── BACKLOG.md              Product backlog
├── prototype/
│   └── index.html              Protótipo navegável
└── sistema/
    ├── backend/                API REST
    │   ├── db/
    │   │   ├── schema.sql      Modelo físico (cópia fiel do DER)
    │   │   ├── seed.js         Dados fictícios
    │   │   └── setup.js        Apaga e recria o banco
    │   ├── src/
    │   │   ├── server.js       Sobe a API na porta configurada
    │   │   ├── app.js          Monta o Express: middlewares, rotas e tratador de erros
    │   │   ├── config.js       Lê as variáveis do .env (banco, segredo do JWT)
    │   │   ├── db.js           Pool de conexões e função transacao()
    │   │   ├── auth.js         Gera/valida JWT e controla permissões por perfil
    │   │   ├── agenda.js       Gera horários de consulta e calcula horários livres
    │   │   ├── util.js         ErroHttp, validações (CPF, data, hora) e utilitários
    │   │   └── routes/         Uma rota por caso de uso
    │   │       ├── auth.js           UC-1 Login / logout
    │   │       ├── usuarios.js       UC-7 Usuários e perfis
    │   │       ├── pacientes.js      UC-2 Pacientes
    │   │       ├── medicos.js        UC-3 Médicos
    │   │       ├── especialidades.js UC-3 Especialidades
    │   │       ├── horarios.js       UC-4 Horários de atendimento
    │   │       ├── consultas.js      UC-5, UC-6, UC-8, UC-9 Consultas e agenda
    │   │       └── relatorios.js     UC-10 Relatórios
    │   └── test/               Testes automatizados da API e do banco
    ├── frontend/               Interface React
    │   ├── vite.config.js      Porta 5173 e proxy /api → 3001
    │   └── src/
    │       ├── main.jsx        Ponto de entrada (Router + AuthProvider)
    │       ├── App.jsx         Tabela de rotas liberadas por perfil
    │       ├── auth.jsx        Contexto de sessão: entrar, sair, sessão expirada
    │       ├── api.js          Cliente HTTP único da aplicação
    │       ├── formato.js      Funções de formatação para exibição
    │       ├── styles.css      Estilos responsivos (RNF02)
    │       ├── components/     Layout (menu), FormPaciente e componentes de UI
    │       └── pages/          Uma tela por funcionalidade
    ├── e2e/                    Testes de interface (Playwright)
    └── postman/                Coleção para testes manuais
```

## 4. Fluxo básico de funcionamento

### 4.1 Fluxo geral de uma requisição

1. O usuário interage com uma **tela** (`pages/*.jsx`).
2. A tela chama o **`api.js`**, que monta a URL `/api/...`, adiciona o token JWT salvo e envia a requisição.
3. Em desenvolvimento, o **proxy do Vite** repassa `/api` para a API Express (porta 3001).
4. No back-end, o **`app.js`** direciona a requisição para o arquivo de rota correspondente.
5. A rota executa **`autenticar`** (token válido e usuário ativo) e **`permitir(...)`** (perfil autorizado – RN01).
6. A rota valida os dados (`util.js`), aplica as regras de negócio (`agenda.js`) e consulta o banco (`db.js`).
7. O **PostgreSQL** grava ou devolve os dados e reforça as restrições do DER.
8. A resposta volta em JSON. Se houver erro, o **tratador central** do `app.js` converte em uma mensagem amigável (400, 401, 403, 404 ou 409), que a tela mostra ao usuário.

### 4.2 Login (UC-1)

```mermaid
sequenceDiagram
    actor U as Usuário
    participant L as Login.jsx
    participant AU as auth.jsx
    participant API as routes/auth.js
    participant DB as PostgreSQL

    U->>L: informa login e senha
    L->>AU: entrar(login, senha)
    AU->>API: POST /api/auth/login
    API->>DB: busca usuário pelo login
    DB-->>API: usuário + senha_hash
    API->>API: compara senha com bcrypt e gera JWT
    API-->>AU: { token, usuario }
    AU->>AU: salva token (localStorage)
    AU-->>U: abre a página inicial do perfil
```

### 4.3 Agendar consulta sem conflito de horário (UC-5)

Este é o fluxo principal do sistema e mostra como a regra **RN02** (um médico não pode ter duas consultas no mesmo horário) é garantida em **duas camadas**:

```mermaid
sequenceDiagram
    actor R as Recepcionista
    participant T as Agendar.jsx
    participant C as routes/consultas.js
    participant AG as agenda.js
    participant DB as PostgreSQL

    R->>T: escolhe paciente, médico, especialidade, data e hora
    T->>C: POST /api/consultas (com JWT)
    C->>C: autenticar + permitir('RECEPCIONISTA')
    C->>DB: paciente existe? médico ativo? atende a especialidade? (RN11)
    C->>AG: horariosDoDia(médico, data)
    AG->>DB: faixas de atendimento + consultas não canceladas
    AG-->>C: lista de horários (livre / ocupado / passado)
    alt horário fora da faixa, passado ou ocupado
        C-->>T: 400 ou 409 com a mensagem do erro
    else horário livre
        C->>DB: INSERT consulta (situação AGENDADA – RN12)
        alt outra recepção gravou o mesmo horário ao mesmo tempo
            DB-->>C: erro 23505 no índice ux_consulta_medico_horario
            C-->>T: 409 "Este horário não está mais disponível"
        else gravou
            DB-->>C: id da consulta
            C-->>T: 201 + dados da consulta
        end
    end
    T-->>R: mostra confirmação ou mensagem de erro
```

- **1ª camada (aplicação):** `garantirHorarioLivre()` usa `agenda.js` para conferir se o horário existe nas faixas do médico, não está no passado e está livre.
- **2ª camada (banco):** o índice único parcial `ux_consulta_medico_horario` em `(medico_id, data, hora)`, que ignora consultas canceladas, impede duas gravações simultâneas no mesmo horário. Esse ponto é coberto pelo teste da métrica MS-1 (10 tentativas simultâneas geram exatamente 1 consulta).

### 4.4 Ciclo de vida da consulta (UC-8 e UC-9)

```mermaid
stateDiagram-v2
    [*] --> AGENDADA: agendar (UC-5)
    AGENDADA --> CONFIRMADA: confirmar
    AGENDADA --> CANCELADA: cancelar (recepção)
    CONFIRMADA --> CONCLUIDA: concluir
    CONFIRMADA --> CANCELADA: cancelar (recepção)
    CONFIRMADA --> AGENDADA: remarcar (UC-8)
    AGENDADA --> AGENDADA: remarcar (UC-8)
    CANCELADA --> [*]
    CONCLUIDA --> [*]
```

As transições permitidas ficam no objeto `TRANSICOES` de `routes/consultas.js`. Cancelada e Concluída são estados finais.

## 5. Responsabilidades dos principais componentes

### Back-end

| Componente | Responsabilidade |
|---|---|
| `server.js` | Inicia a API na porta configurada |
| `app.js` | Configura o Express (CORS, JSON), registra as rotas em `/api/*` e centraliza o tratamento de erros, traduzindo erros do PostgreSQL (`23505`, `23503`, `23514`) em respostas HTTP |
| `config.js` | Lê o `.env`: dados de conexão do banco e segredo/validade do JWT |
| `db.js` | Mantém o *pool* de conexões e oferece `transacao()` (BEGIN/COMMIT/ROLLBACK) |
| `auth.js` | `gerarToken()` cria o JWT; `autenticar` valida o token e se o usuário está ativo (RN10); `permitir(...perfis)` libera a rota só para os perfis indicados (RN01); `encerrarSessao()` bloqueia o token no logout |
| `agenda.js` | `gerarHorarios()` divide uma faixa de atendimento em horários (ex.: 08:00–10:00 de 30 em 30 min); `horariosDoDia()` marca cada horário como livre, ocupado ou passado; `consultasFuturasNaFaixa()` impede alterar ou remover faixas que tenham consultas futuras (RN06) |
| `util.js` | Classe `ErroHttp`, wrapper `rota()` para funções assíncronas, validação de CPF (RN04), data e hora, conversões de horário |
| `routes/*.js` | Um arquivo por caso de uso: recebem a requisição, validam a entrada, aplicam as regras e devolvem JSON |

### Front-end

| Componente | Responsabilidade |
|---|---|
| `main.jsx` | Monta a aplicação com o `BrowserRouter` e o `AuthProvider` |
| `App.jsx` | Define quais rotas cada perfil pode acessar e redireciona para a página inicial do perfil |
| `auth.jsx` | Guarda o usuário logado, faz `entrar`/`sair` e volta para o login quando a sessão expira |
| `api.js` | Único ponto de comunicação com a API: anexa o token, trata erros de rede e transforma respostas de erro em mensagens |
| `components/Layout.jsx` | Menu lateral (vira gaveta no celular) e área de conteúdo |
| `pages/*.jsx` | Telas: Login, Agenda, Agendar, Pacientes, Médicos, Horários, Usuários e Relatórios |

### Banco de dados

| Tabela | Conteúdo |
|---|---|
| `usuario` | Contas de acesso, perfil (Administrador, Recepcionista, Médico) e senha com bcrypt |
| `paciente` | Dados do paciente; CPF único (RN04) |
| `medico` | Dados do médico; CRM único (RN05); pode estar ligado a um usuário |
| `especialidade` / `medico_especialidade` | Especialidades e quais o médico atende (N:N) |
| `horario_atendimento` | Faixas semanais de atendimento e duração da consulta (RN07) |
| `consulta` | Agendamentos, situação e quem registrou; índice único contra conflito (RN02) |

## 6. Decisões de arquitetura

- **Segurança em duas pontas:** o front esconde as telas que o perfil não pode usar, mas quem garante a permissão é o back-end, que valida cada chamada com `permitir()`.
- **Regras críticas também no banco:** além da validação na API, o PostgreSQL reforça unicidade de CPF/CRM, valores permitidos de situação e o conflito de horário. Assim os dados ficam corretos mesmo com acessos simultâneos.
- **Erros tratados em um só lugar:** o tratador central do `app.js` evita repetir `try/catch` em cada rota e padroniza as mensagens.
- **Uma rota por caso de uso:** facilita a rastreabilidade entre requisitos (RF/UC) e código.
- **API sem estado (JWT):** facilita escalar a API, porque qualquer instância consegue validar o token. A lista de tokens encerrados fica em memória, uma limitação aceita para a execução local.
