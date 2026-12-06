
# Product Backlog

## Sistema de Gestão e Agendamento para Clínica Médica

**Disciplina:** PEX0162 – Engenharia de Software  
**Instituição:** UFERSA – Campus Pau dos Ferros  
**Product Owner:** Stheffany da Câmara Guilhermino

## 1. Objetivo

Este documento apresenta o Product Backlog do projeto, consolidando os requisitos definidos durante o levantamento de requisitos, o planejamento e a modelagem do sistema.

Os itens foram priorizados utilizando o método MoSCoW, considerando as necessidades da clínica, o prazo de desenvolvimento e o escopo definido para o MVP.

## 2. Critérios de priorização

| Prioridade | MoSCoW | Descrição |
|---|---|---|
| Alta | Must Have | Funcionalidade essencial (deve ter). |
| Média | Should Have | Funcionalidade importante (deveria ter). |
| Baixa | Could Have | Funcionalidade complementar (poderia ter). |

## 3. Backlog de requisitos funcionais

| ID | Funcionalidade | História de usuário | Prioridade | Status |
|---|---|---|---|---|
| RF01 | Autenticação e controle de acesso por perfil | Como usuário, quero acessar o sistema com minhas credenciais e utilizar somente as funções permitidas ao meu perfil, para garantir um acesso seguro. | Alta | Implementado |
| RF02 | Cadastro e pesquisa de pacientes | Como recepcionista, quero cadastrar, pesquisar e atualizar os dados dos pacientes, para facilitar a identificação e o agendamento de consultas. | Alta | Implementado |
| RF03 | Cadastro de médicos e especialidades | Como administrador, quero cadastrar médicos e associá-los às suas especialidades, para organizar os profissionais disponíveis para atendimento. | Alta | Implementado |
| RF04 | Horários de atendimento | Como administrador ou recepcionista, quero cadastrar os horários de atendimento dos médicos, para disponibilizar horários válidos para agendamento. | Alta | Implementado |
| RF05 | Agendamento de consultas | Como recepcionista, quero agendar consultas nos horários disponíveis dos médicos, para evitar conflitos e organizar os atendimentos. | Alta | Implementado |
| RF06 | Consulta da agenda | Como recepcionista ou médico, quero consultar a agenda de atendimentos de acordo com as permissões do meu perfil, para acompanhar as consultas registradas. | Alta | Implementado |
| RF07 | Remarcação e cancelamento | Como recepcionista, quero remarcar ou cancelar consultas, para atender às solicitações dos pacientes e liberar horários. | Média | Implementado |
| RF08 | Situação da consulta | Como recepcionista ou médico, quero acompanhar e atualizar a situação das consultas conforme as permissões do meu perfil, para manter os atendimentos organizados. | Média | Implementado |
| RF09 | Relatórios básicos | Como administrador, quero consultar relatórios por período, médico e situação da consulta, para acompanhar os atendimentos da clínica. | Baixa | Implementado |

## 4. Critérios de aceitação

### RF01 – Autenticação e controle de acesso

- Permitir login com credenciais válidas.
- Impedir o acesso com credenciais inválidas ou contas desativadas.
- Restringir as funcionalidades de acordo com o perfil do usuário.
- Permitir ao administrador cadastrar e desativar usuários.

### RF02 – Cadastro e pesquisa de pacientes

- Permitir cadastrar e atualizar os dados dos pacientes.
- Permitir pesquisar por nome, CPF ou telefone.
- Impedir cadastros com CPF duplicado.
- Validar os dados obrigatórios.

### RF03 – Cadastro de médicos e especialidades

- Permitir cadastrar médicos e especialidades.
- Impedir o cadastro de CRM duplicado.
- Exigir pelo menos uma especialidade para cada médico.
- Permitir desativar médicos, preservando o histórico.

### RF04 – Horários de atendimento

- Permitir cadastrar dia da semana, faixa de horário e duração da consulta.
- Impedir a sobreposição de faixas de atendimento do mesmo médico.
- Garantir que o horário final seja maior que o inicial.
- Impedir a remoção direta de faixas com consultas futuras associadas.

### RF05 – Agendamento de consultas

- Permitir selecionar paciente, especialidade e médico.
- Disponibilizar somente horários válidos e livres para seleção.
- Impedir dois agendamentos não cancelados para o mesmo médico, data e horário.
- Registrar novas consultas com a situação Agendada.

### RF06 – Consulta da agenda

- Permitir consultar a agenda por data e médico.
- Exibir as informações das consultas registradas.
- Garantir que o médico visualize somente a própria agenda.
- Informar quando não houver consultas para os filtros selecionados.

### RF07 – Remarcação e cancelamento

- Permitir remarcar consultas para horários disponíveis.
- Aplicar as regras de conflito ao novo horário.
- Liberar o horário após o cancelamento.
- Preservar o registro da consulta cancelada.

### RF08 – Situação da consulta

- Registrar as situações Agendada, Confirmada, Cancelada e Concluída.
- Permitir atualizações conforme as permissões do usuário.
- Manter a situação da consulta atualizada na agenda.

### RF09 – Relatórios básicos

- Permitir consultar relatórios de consultas.
- Disponibilizar filtros por período, médico e situação.

## 5. Requisitos não funcionais

| ID | Categoria | Descrição | Prioridade | Status |
|---|---|---|---|---|
| RNF01 | Segurança | Autenticação por JWT, armazenamento de senhas com hash bcrypt e controle de acesso conforme o perfil do usuário. | Alta | Implementado |
| RNF02 | Usabilidade e responsividade | Interface simples e adequada para utilização em computadores e dispositivos móveis. | Alta | Implementado |

## 6. Planejamento das sprints

| Sprint | Requisitos planejados |
|---|---|
| Sprint 0 | Planejamento inicial e organização da equipe. |
| Sprint 1 | Levantamento de requisitos, visão e escopo e preparação técnica. |
| Sprint 2 | Modelagem, protótipos, RF01 e RNF01. |
| Sprint 3 | RF02, RF03, RF04 e RNF02. |
| Sprint 4 | RF05, RF06, RF07, RF08, RF09 conforme disponibilidade, RNF02 e testes. |

No planejamento inicial, a ordem de corte em caso de atraso era RF09, RF08 e RF07, preservando os requisitos essenciais do MVP.

## 7. Status final do MVP

- Requisitos funcionais essenciais: 6 de 6 implementados.
- Requisitos funcionais complementares: 3 de 3 implementados.
- Requisitos não funcionais: 2 de 2 atendidos.
- Total de requisitos funcionais implementados: 9 de 9.
- Testes automatizados: 147, sendo 103 de API e banco de dados e 44 de interface no navegador.

## 8. Funcionalidades fora do escopo atual

- Portal de acesso do paciente.
- Prontuário eletrônico.
- Módulo financeiro.
- Notificações automáticas.
- Bloqueio de datas específicas, como férias e feriados.

## 9. Documentos de referência

- Planejamento do Projeto – Unidade I.
- Documento de Visão e Escopo – Unidade II.
- Levantamento de Requisitos – Unidade II.
- Detalhamento dos Casos de Uso – Unidade II.
- Pitch Técnico – Unidade III.
