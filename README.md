# Sistema de Gestão e Agendamento para Clínica Médica

Projeto da disciplina **PEX0162 – Engenharia de Software (2026.2)**, UFERSA – Pau dos Ferros.

Equipe: Karllos Eduardo de Lima Costa · Gabriel Souza Almeida · Stheffany da Câmara Guilhermino · Valderi Alves de Souza Neto

Aplicação web para a recepção, os médicos e a administração de uma clínica: cadastro de pacientes, médicos,
especialidades e horários de atendimento, agendamento de consultas **sem conflito de horário** e consulta da agenda.

## Estrutura do repositório

```
sistema/
  backend/                API REST – Node.js + Express + PostgreSQL
    db/schema.sql         Modelo físico (cópia fiel do DER)
    db/seed.js            Dados fictícios
    db/setup.js           Cria o banco do zero
    src/routes/           Uma rota por caso de uso
    test/                 Testes automatizados da API e do banco
  frontend/               Interface – React + Vite
  e2e/                    Testes de interface (Playwright + Google Chrome)
  postman/                Coleção do Postman para testes manuais da API
```

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end | React 18 + Vite, React Router, CSS puro e responsivo |
| Back-end | Node.js + Express, senhas com bcrypt, login com token JWT |
| Banco | PostgreSQL |
| Testes | `node:test` + supertest (API e banco), Playwright (interface) e Postman (manuais) |

## Como rodar

Pré-requisitos: **Node.js 20+** e **PostgreSQL** instalados e rodando.

1. Configure o banco no back-end:

   ```powershell
   cd sistema/backend
   copy .env.example .env
   ```

   Abra o `.env` e coloque em `DB_PASSWORD` a senha do usuário `postgres` da sua máquina.

2. Instale as dependências e crie o banco (com dados fictícios):

   ```powershell
   npm install
   npm run db:setup
   ```

   > `db:setup` **apaga e recria** o banco `clinica`. Use quando quiser voltar ao estado inicial.

3. Suba a API (deixe este terminal aberto):

   ```powershell
   npm run dev
   ```

4. Em outro terminal, suba o front-end:

   ```powershell
   cd sistema/frontend
   npm install
   npm run dev
   ```

5. Acesse **http://localhost:5173**. Pelo celular, na mesma rede Wi-Fi, use o endereço "Network" que o Vite mostra.

### Usuários de teste (dados fictícios)

| Perfil | Login | Senha |
|---|---|---|
| Administrador | `admin` | `admin123` |
| Recepcionista | `recepcao` | `recepcao123` |
| Médico (Dra. Ana Lima) | `ana.lima` | `medico123` |
| Médico (Dr. Bruno Costa) | `bruno.costa` | `medico123` |

## Testes

São 147 testes automatizados, que podem ser repetidos a qualquer momento.

**API e banco (103 testes):**

```powershell
cd sistema/backend
npm test
```

- Usam um banco separado (`clinica_test`), recriado a cada execução.
- Cobrem as regras RN01–RN12, todos os fluxos (principal, alternativos e de exceção) dos casos de uso, a matriz de permissões por perfil e as restrições do DER.
- Incluem a métrica **MS-1**: 10 tentativas *simultâneas* de agendar o mesmo horário geram exatamente 1 consulta.

**Interface (44 testes, no Google Chrome instalado):**

```powershell
cd sistema/e2e
npm install
npm test
```

- Sobem uma API e um front-end próprios (portas 3101 e 5174) com o banco `clinica_e2e`. Não é preciso deixar o sistema rodando antes.
- Percorrem os casos de uso com cada perfil, no computador e no celular.
- Salvam screenshots em `sistema/e2e/evidencias/`. Para ver o relatório HTML, rode `npm run relatorio`.

**Testes manuais:** importe `sistema/postman/Clinica.postman_collection.json` no Postman e rode primeiro um dos logins.

## O que cada perfil pode fazer (RN01)

| Função | Administrador | Recepcionista | Médico |
|---|:-:|:-:|:-:|
| Usuários e perfis (UC-7) | ✔ | | |
| Médicos e especialidades (UC-3) | ✔ | | |
| Horários de atendimento (UC-4) | ✔ | ✔ | |
| Pacientes (UC-2) | | ✔ | |
| Agendar consulta (UC-5) | | ✔ | |
| Agenda (UC-6) | | ✔ (todos os médicos) | ✔ (só a própria – RN08) |
| Remarcar/cancelar (UC-8) | | ✔ | |
| Confirmar/concluir consulta (UC-9) | | ✔ | ✔ (só as próprias) |
| Relatórios (UC-10) | ✔ | | |

## Rastreabilidade: requisitos → código

| Requisito | Onde está |
|---|---|
| RF01, RNF01 – Login e perfis | `backend/src/auth.js`, `routes/auth.js`, `routes/usuarios.js`, `frontend/src/pages/Login.jsx`, `Usuarios.jsx` |
| RF02 – Pacientes | `routes/pacientes.js`, `pages/Pacientes.jsx`, `components/FormPaciente.jsx` |
| RF03 – Médicos e especialidades | `routes/medicos.js`, `routes/especialidades.js`, `pages/Medicos.jsx` |
| RF04 – Horários | `routes/horarios.js`, `src/agenda.js`, `pages/Horarios.jsx` |
| RF05 – Agendamento sem conflito | `routes/consultas.js` (POST), `src/agenda.js`, índice `ux_consulta_medico_horario`, `pages/Agendar.jsx` |
| RF06 – Agenda | `routes/consultas.js` (GET /agenda), `pages/Agenda.jsx` |
| RF07 – Remarcar e cancelar | `routes/consultas.js` (PATCH /remarcar e /situacao), `pages/Agenda.jsx` |
| RF08 – Situação da consulta | `routes/consultas.js` (PATCH /situacao) |
| RF09 – Relatórios | `routes/relatorios.js`, `pages/Relatorios.jsx` |
| RNF02 – Responsividade | `frontend/src/styles.css` (menu lateral vira gaveta e tabelas viram cartões no celular) |

### Decisões de implementação

- **RN02 em duas camadas:** a API verifica se o horário está livre, e o índice único parcial do PostgreSQL
  barra gravações simultâneas. O erro do banco vira a mensagem do fluxo E1 do UC-5.
- **Horários livres** (`Medico.horariosLivres` no diagrama de classes) são calculados dividindo cada faixa pela
  duração da consulta e removendo os horários ocupados e os que já passaram.
- **Situação da consulta:** Agendada → Confirmada → Concluída, e Agendada/Confirmada → Cancelada. Cancelada e Concluída
  são finais. Ao remarcar, a consulta volta para Agendada. O cancelamento é feito pela recepção.
- O `schema.sql` da documentação foi usado **sem alterações**.
