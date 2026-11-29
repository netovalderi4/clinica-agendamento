-- Sistema de Gestão e Agendamento para Clínica Médica – modelo físico (PostgreSQL)

CREATE TABLE usuario (
  id          SERIAL PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  login       VARCHAR(100) NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL,                       -- RN09: bcrypt
  perfil      VARCHAR(20)  NOT NULL
              CHECK (perfil IN ('ADMINISTRADOR','RECEPCIONISTA','MEDICO')),
  ativo       BOOLEAN NOT NULL DEFAULT TRUE,               -- RN10
  criado_em   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE paciente (
  id              SERIAL PRIMARY KEY,
  nome            VARCHAR(100) NOT NULL,
  cpf             CHAR(11) NOT NULL UNIQUE,                -- RN04
  telefone        VARCHAR(20) NOT NULL,
  data_nascimento DATE NOT NULL,
  criado_em       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE especialidade (
  id    SERIAL PRIMARY KEY,
  nome  VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE medico (
  id          SERIAL PRIMARY KEY,
  nome        VARCHAR(100) NOT NULL,
  crm         VARCHAR(20) NOT NULL UNIQUE,                 -- RN05
  usuario_id  INT UNIQUE REFERENCES usuario(id),           -- conta do médico (opcional)
  ativo       BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE medico_especialidade (
  medico_id        INT NOT NULL REFERENCES medico(id),
  especialidade_id INT NOT NULL REFERENCES especialidade(id),
  PRIMARY KEY (medico_id, especialidade_id)
);

CREATE TABLE horario_atendimento (
  id           SERIAL PRIMARY KEY,
  medico_id    INT NOT NULL REFERENCES medico(id) ON DELETE CASCADE,
  dia_semana   SMALLINT NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),  -- 0 = domingo
  hora_inicio  TIME NOT NULL,
  hora_fim     TIME NOT NULL,
  duracao_min  SMALLINT NOT NULL DEFAULT 30 CHECK (duracao_min > 0),
  CHECK (hora_fim > hora_inicio)                           -- RN07
);

CREATE TABLE consulta (
  id                SERIAL PRIMARY KEY,
  paciente_id       INT NOT NULL REFERENCES paciente(id),
  medico_id         INT NOT NULL REFERENCES medico(id),
  especialidade_id  INT NOT NULL REFERENCES especialidade(id),
  registrada_por    INT NOT NULL REFERENCES usuario(id),
  data              DATE NOT NULL,
  hora              TIME NOT NULL,
  situacao          VARCHAR(20) NOT NULL DEFAULT 'AGENDADA'  -- RN12
                    CHECK (situacao IN ('AGENDADA','CONFIRMADA','CANCELADA','CONCLUIDA')),
  observacao        TEXT,
  criada_em         TIMESTAMP NOT NULL DEFAULT NOW()
);

-- RN02: um médico não pode ter duas consultas ativas na mesma data e hora
CREATE UNIQUE INDEX ux_consulta_medico_horario
  ON consulta (medico_id, data, hora)
  WHERE situacao <> 'CANCELADA';
