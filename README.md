# Sistema de Gestão e Agendamento para Clínica Médica

Projeto da disciplina **PEX0162 – Engenharia de Software (2026.2)**, UFERSA – Pau dos Ferros.

Equipe: Karllos Eduardo de Lima Costa · Gabriel Souza Almeida · Stheffany da Câmara Guilhermino · Valderi Alves de Souza Neto

Aplicação web para a recepção, os médicos e a administração de uma clínica: cadastro de pacientes, médicos,
especialidades e horários de atendimento, agendamento de consultas **sem conflito de horário** e consulta da agenda.

## Objetivo do sistema

Informatizar o agendamento de consultas de uma clínica médica, garantindo que **nenhum médico tenha duas consultas no mesmo horário** e que recepção, médicos e administração tenham acesso rápido e controlado (por perfil) às informações de que precisam.

## Descrição do problema

Em muitas clínicas, a marcação de consultas ainda é feita em agenda de papel, planilhas ou mensagens. Isso causa problemas como:

- **Conflito de horários:** dois pacientes marcados com o mesmo médico no mesmo horário, principalmente quando mais de uma pessoa agenda ao mesmo tempo;
- **Dificuldade para ver horários livres:** a recepção precisa conferir manualmente os dias e as faixas de atendimento de cada médico;
- **Informação espalhada:** dados de pacientes, médicos e especialidades ficam em lugares diferentes e desatualizados;
- **Falta de controle de acesso:** qualquer pessoa consegue alterar a agenda, e o médico não tem uma visão própria das suas consultas;
- **Pouca visibilidade para a gestão:** é difícil saber quantas consultas foram realizadas, canceladas ou estão pendentes.

## Principais funcionalidades

- **Login com perfis** (Administrador, Recepcionista e Médico), com permissões diferentes para cada um;
- **Cadastro de usuários**, com bloqueio de acesso de usuários inativos;
- **Cadastro de pacientes**, com validação de CPF;
- **Cadastro de médicos e especialidades**, incluindo quais especialidades cada médico atende;
- **Horários de atendimento** por dia da semana e duração da consulta;
- **Agendamento de consultas sem conflito de horário**, mostrando apenas os horários livres;
- **Agenda do dia** por médico (a recepção vê todos; o médico vê só a própria);
- **Remarcação e cancelamento** de consultas;
- **Atualização da situação** da consulta (Agendada → Confirmada → Concluída, ou Cancelada);
- **Relatórios** para a administração;
- **Interface responsiva**, que funciona no computador e no celular.

## Protótipo navegável

- Link: https://main.dyvna361to5m2.amplifyapp.com
- Arquivo: [`prototype/index.html`](prototype/index.html), que também pode ser aberto direto no navegador.

Para navegar, use os botões "Entrar rapidamente como" na tela de login. Os dados são fictícios.

## Status atual do desenvolvimento

**MVP concluído e funcional.**

| Item | Status |
|---|---|
| RF01 – Login e perfis | ✅ Implementado |
| RF02 – Pacientes | ✅ Implementado |
| RF03 – Médicos e especialidades | ✅ Implementado |
| RF04 – Horários de atendimento | ✅ Implementado |
| RF05 – Agendamento sem conflito | ✅ Implementado |
| RF06 – Agenda | ✅ Implementado |
| RF07 – Remarcar e cancelar | ✅ Implementado |
| RF08 – Situação da consulta | ✅ Implementado |
| RF09 – Relatórios | ✅ Implementado |
| RNF01 – Segurança (senha com hash e JWT) | ✅ Implementado |
| RNF02 – Responsividade | ✅ Implementado |
| Testes automatizados | ✅ 147 testes (103 de API/banco e 44 de interface) |

Limitações conhecidas:

- O sistema roda localmente (ainda não há deploy em servidor);
- A lista de sessões encerradas (logout) fica em memória e é limpa quando a API reinicia.

## Documentação

- [Arquitetura do sistema](docs/ARQUITETURA.md): tecnologias, estrutura de pastas, fluxo de funcionamento e responsabilidades dos componentes.
- [Product Backlog](docs/BACKLOG.md): requisitos funcionais e não funcionais, histórias de usuário, prioridades MoSCoW, critérios de aceitação, rastreabilidade e status de implementação.

## Estrutura do repositório

```
docs/                     Arquitetura (ARQUITETURA.md) e backlog (BACKLOG.md)
prototype/index.html      Protótipo navegável (abre direto no navegador)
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
