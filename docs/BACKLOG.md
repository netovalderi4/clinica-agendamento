
# Product Backlog

## Sistema de Gestão e Agendamento para Clínica Médica

**Disciplina:** PEX0162 – Engenharia de Software  
**Instituição:** Universidade Federal Rural do Semi-Árido (UFERSA)  
**Semestre:** 2026.2

## 1. Objetivo

Este documento apresenta o Product Backlog do Sistema de Gestão e Agendamento para Clínica Médica, consolidando os requisitos definidos durante as etapas de planejamento, levantamento de requisitos e modelagem.

Os itens foram priorizados considerando as necessidades da clínica, as regras de negócio, o prazo de desenvolvimento e o escopo estabelecido para o Produto Mínimo Viável (MVP).

## 2. Método de priorização

A priorização dos requisitos foi realizada utilizando o método MoSCoW, permitindo identificar as funcionalidades essenciais e complementares do sistema.

| Prioridade | Classificação MoSCoW | Descrição |
|---|---|---|
| Alta | Must Have | Requisito essencial para o funcionamento do sistema. |
| Média | Should Have | Requisito importante, mas não indispensável para a primeira entrega. |
| Baixa | Could Have | Requisito complementar, condicionado à disponibilidade de tempo. |


## 3. Backlog de requisitos funcionais

| ID | Funcionalidade | História de usuário | Prioridade | Caso de uso | Status |
|---|---|---|---|---|---|
| RF01 | Autenticação e controle de acesso por perfil | Como usuário, quero acessar o sistema com minhas credenciais e utilizar somente as funcionalidades permitidas ao meu perfil, para garantir um acesso seguro. Como administrador, quero gerenciar e desativar contas de usuários, para controlar o acesso ao sistema e preservar o histórico. | Alta – Must Have | UC-1, UC-7 | Implementado |
| RF02 | Cadastro e pesquisa de pacientes | Como recepcionista, quero cadastrar, pesquisar e atualizar os dados dos pacientes, para facilitar a identificação e o agendamento de consultas. | Alta – Must Have | UC-2 | Implementado |
| RF03 | Cadastro de médicos e especialidades | Como administrador, quero cadastrar e gerenciar médicos e suas especialidades, para organizar os profissionais disponíveis para atendimento. | Alta – Must Have | UC-3 | Implementado |
| RF04 | Horários de atendimento | Como administrador ou recepcionista, quero gerenciar os horários de atendimento dos médicos, para disponibilizar horários válidos para agendamento. | Alta – Must Have | UC-4 | Implementado |
| RF05 | Agendamento sem conflito de horário | Como recepcionista, quero agendar consultas de acordo com a especialidade, o médico e os horários disponíveis, para evitar conflitos e organizar os atendimentos da clínica. | Alta – Must Have | UC-5 | Implementado |
| RF06 | Consulta da agenda | Como recepcionista, quero consultar a agenda por data e médico, para acompanhar os atendimentos da clínica. Como médico, quero visualizar somente a minha agenda, para acompanhar minhas consultas. | Alta – Must Have | UC-6 | Implementado |
| RF07 | Remarcação e cancelamento de consultas | Como recepcionista, quero remarcar consultas para horários disponíveis ou cancelá-las, liberando os horários anteriormente ocupados e preservando o histórico de atendimentos. | Média – Should Have | UC-8 | Implementado |
| RF08 | Situação da consulta | Como recepcionista ou médico, quero acompanhar e atualizar a situação das consultas conforme as permissões do meu perfil e as regras de transição, para manter os atendimentos organizados. | Média – Should Have | UC-9 | Implementado |
| RF09 | Relatórios básicos | Como administrador, quero consultar relatórios por período, médico e situação da consulta, para acompanhar os atendimentos da clínica. | Baixa – Could Have | UC-10 | Implementado |


## 4. Critérios de aceitação

### RF01 – Autenticação e controle de acesso por perfil

- Permitir o login com credenciais válidas.
- Impedir o acesso com credenciais inválidas ou contas desativadas.
- Restringir as funcionalidades conforme o perfil do usuário.
- Permitir ao administrador cadastrar, alterar, desativar e reativar usuários.
- Impedir o cadastro de logins duplicados.
- Vincular as contas com perfil Médico ao respectivo cadastro do médico.
- Preservar o histórico dos usuários, permitindo sua desativação em vez da exclusão.
- Permitir o encerramento da sessão.

**Regras de negócio relacionadas:** RN01, RN09 e RN10.

### RF02 – Cadastro e pesquisa de pacientes

- Permitir cadastrar e atualizar os dados dos pacientes.
- Permitir pesquisar pacientes por nome, CPF ou telefone.
- Validar o preenchimento dos dados obrigatórios.
- Impedir o cadastro de pacientes com CPF duplicado.
- Disponibilizar os pacientes cadastrados para o agendamento de consultas.

**Regra de negócio relacionada:** RN04.

### RF03 – Cadastro de médicos e especialidades

- Permitir cadastrar médicos e especialidades.
- Impedir o cadastro de médicos com CRM duplicado.
- Exigir pelo menos uma especialidade associada a cada médico.
- Impedir o cadastro de especialidades duplicadas.
- Permitir desativar médicos, preservando o histórico de consultas.
- Impedir novos agendamentos para médicos desativados.

**Regra de negócio relacionada:** RN05.

### RF04 – Horários de atendimento

- Permitir cadastrar o dia da semana, a faixa de horário e a duração da consulta.
- Garantir que o horário final seja maior que o horário inicial.
- Impedir a sobreposição de faixas de atendimento do mesmo médico.
- Permitir alterar ou remover faixas de atendimento.
- Impedir a remoção direta de faixas com consultas futuras associadas.

**Regras de negócio relacionadas:** RN03, RN06 e RN07.

### RF05 – Agendamento sem conflito de horário

- Permitir selecionar o paciente, a especialidade e o médico.
- Garantir que a especialidade selecionada esteja associada ao médico escolhido.
- Permitir selecionar somente horários livres e válidos.
- Impedir dois agendamentos não cancelados para o mesmo médico, na mesma data e horário.
- Garantir a validação de conflitos na aplicação e no banco de dados.
- Registrar toda nova consulta com a situação Agendada.

**Regras de negócio relacionadas:** RN02, RN03, RN11 e RN12.

### RF06 – Consulta da agenda

- Permitir consultar a agenda por data e médico.
- Exibir as informações das consultas registradas.
- Permitir que a recepcionista consulte a agenda dos médicos.
- Garantir que cada médico visualize somente a própria agenda.
- Informar quando não houver consultas para os filtros selecionados.

**Regra de negócio relacionada:** RN08.

### RF07 – Remarcação e cancelamento de consultas

- Permitir à recepcionista remarcar consultas para horários disponíveis.
- Permitir à recepcionista cancelar consultas.
- Aplicar as regras de disponibilidade e conflito ao novo horário.
- Liberar o horário anteriormente ocupado após a remarcação.
- Alterar a situação da consulta para Agendada após a remarcação.
- Liberar o horário após o cancelamento.
- Preservar o registro da consulta cancelada, sem excluí-lo do sistema.

**Regras de negócio relacionadas:** RN02 e RN03.

### RF08 – Situação da consulta

- Registrar as situações Agendada, Confirmada, Cancelada e Concluída.
- Permitir alterações de situação conforme as permissões do usuário.
- Permitir ao médico confirmar e concluir consultas de sua própria agenda.
- Restringir o cancelamento de consultas à recepcionista.
- Respeitar as transições de situação previstas nos casos de uso.
- Exibir a situação atualizada da consulta na agenda.

**Regra de negócio relacionada:** RN12.

### RF09 – Relatórios básicos

- Permitir ao administrador consultar relatórios de consultas.
- Disponibilizar filtros por período, médico e situação.
- Apresentar os resultados de acordo com os filtros selecionados.

## 5. Requisitos não funcionais

| ID | Categoria | Descrição | Prioridade | Status |
|---|---|---|---|---|
| RNF01 | Segurança de acesso | Utilizar autenticação por token JWT, armazenamento de senhas por hash bcrypt e controle de acesso conforme o perfil autorizado. | Alta – Must Have | Atendido |
| RNF02 | Usabilidade e responsividade | Disponibilizar uma interface simples e responsiva, adequada aos principais navegadores de computadores e dispositivos móveis. | Alta – Must Have | Atendido |

## 6. Planejamento das entregas

O desenvolvimento foi planejado de forma incremental, utilizando Scrum adaptado e priorização dos requisitos conforme o escopo do MVP.

| Sprint | Atividades e requisitos planejados |
|---|---|
| Sprint 0 | Planejamento inicial e organização da equipe. |
| Sprint 1 | Levantamento de requisitos, visão e escopo e preparação técnica. |
| Sprint 2 | Modelagem do sistema e autenticação de usuários (RF01). |
| Sprint 3 | Cadastro de pacientes, médicos, especialidades e horários (RF02, RF03 e RF04). |
| Sprint 4 | Agendamento, consulta da agenda, funcionalidades complementares e testes (RF05 a RF09). |

Os requisitos não funcionais RNF01 e RNF02 foram considerados ao longo do desenvolvimento.

No planejamento inicial, caso houvesse necessidade de redução do escopo, a ordem de retirada dos requisitos complementares seria:

**RF09 → RF08 → RF07**

Dessa forma, os requisitos essenciais RF01 a RF06, RNF01 e RNF02 seriam preservados.

## 7. Status final da entrega

| Categoria | Total previsto | Total entregue |
|---|---:|---:|
| Requisitos funcionais essenciais | 6 | 6 |
| Requisitos funcionais complementares | 3 | 3 |
| Requisitos não funcionais | 2 | 2 |
| **Total** | **11** | **11** |

O MVP foi concluído com todos os requisitos funcionais implementados, incluindo as funcionalidades complementares previstas no planejamento.

Conforme os resultados apresentados na avaliação da Unidade III, foram realizados:

- 103 testes automatizados de API e banco de dados;
- 44 testes automatizados de interface no navegador;
- 147 testes automatizados no total;
- Identificação e correção de 6 bugs durante a etapa de validação.

## 8. Funcionalidades fora do escopo atual

As seguintes funcionalidades não fazem parte do escopo da versão atual:

- Portal de acesso do paciente;
- Prontuário eletrônico;
- Módulo financeiro;
- Notificações automáticas;
- Bloqueio de datas específicas, como férias e feriados.

Essas funcionalidades poderão ser avaliadas em futuras versões do sistema, conforme as necessidades da clínica.

## 9. Documentos de referência

- Planejamento do Projeto – Unidade I.
- Documento de Visão e Escopo – Documentação V2.
- Levantamento de Requisitos – Documentação V2.
- Diagrama de Casos de Uso – Documentação V2.
- Detalhamento dos Casos de Uso – Documentação V2.
- Diagrama de Classes – Documentação V2.
- Diagrama Entidade-Relacionamento – Documentação V2.
- Pitch Técnico – Unidade III.
