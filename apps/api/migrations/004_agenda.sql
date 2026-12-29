-- Up Migration
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE recursos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tipo text NOT NULL CHECK(tipo IN ('sala','equipamento')),
 nome text NOT NULL,
 capacidade int NOT NULL CHECK(capacidade BETWEEN 1 AND 100),
 UNIQUE(tipo,nome)
);
CREATE TABLE servicos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nome text NOT NULL UNIQUE,
 modalidade text NOT NULL CHECK(modalidade IN ('pilates','acupuntura','fisioterapia')),
 duracao int NOT NULL CHECK(duracao BETWEEN 1 AND 480),
 preparo int NOT NULL CHECK(preparo BETWEEN 0 AND 120),
 capacidade int NOT NULL CHECK(capacidade BETWEEN 1 AND 100 AND (modalidade='pilates' OR capacidade=1)),
 equipamento uuid REFERENCES recursos
);
CREATE TABLE bloqueios (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tipo text NOT NULL CHECK(tipo IN ('unidade','profissional','paciente','sala','equipamento','feriado')),
 alvo uuid,
 periodo tstzrange NOT NULL,
 motivo text NOT NULL,
 ativo boolean NOT NULL DEFAULT true,
 CHECK ((tipo IN ('unidade','feriado'))=(alvo IS NULL))
);
CREATE TABLE series (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 paciente uuid NOT NULL REFERENCES pacientes,
 servico uuid NOT NULL REFERENCES servicos,
 profissional uuid NOT NULL REFERENCES contas,
 sala uuid NOT NULL REFERENCES recursos,
 inicio date NOT NULL,
 termino date NOT NULL,
 dias text NOT NULL,
 horario time NOT NULL,
 frequencia int NOT NULL
);
CREATE TABLE ocorrencias (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 servico uuid NOT NULL REFERENCES servicos,
 profissional uuid NOT NULL REFERENCES contas,
 sala uuid NOT NULL REFERENCES recursos,
 equipamento uuid REFERENCES recursos,
 periodo tstzrange NOT NULL,
 capacidade int NOT NULL CHECK(capacidade>0),
 ativa boolean NOT NULL DEFAULT true,
 EXCLUDE USING gist (profissional WITH =, periodo WITH &&) WHERE (ativa),
 EXCLUDE USING gist (sala WITH =, periodo WITH &&) WHERE (ativa),
 EXCLUDE USING gist (equipamento WITH =, periodo WITH &&) WHERE (ativa)
);
CREATE TABLE reservas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 serie uuid NOT NULL REFERENCES series,
 ocorrencia uuid NOT NULL REFERENCES ocorrencias,
 paciente uuid NOT NULL REFERENCES pacientes,
 periodo tstzrange NOT NULL,
 estado text NOT NULL DEFAULT 'agendada' CHECK(estado IN ('agendada','confirmada','chegada','falta','cancelada','remarcada')),
 motivo text,
 anterior uuid UNIQUE REFERENCES reservas,
 reposicao uuid REFERENCES reservas,
 EXCLUDE USING gist (paciente WITH =, periodo WITH &&) WHERE (estado IN ('agendada','confirmada','chegada'))
);
CREATE UNIQUE INDEX reposicao_unica ON reservas(reposicao) WHERE estado NOT IN ('cancelada','remarcada');
CREATE INDEX reservas_turma ON reservas(ocorrencia);
CREATE INDEX reservas_serie ON reservas(serie);
CREATE TABLE espera (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ocorrencia uuid NOT NULL REFERENCES ocorrencias,
 paciente uuid NOT NULL REFERENCES pacientes,
 criada timestamptz NOT NULL DEFAULT clock_timestamp(),
 estado text NOT NULL DEFAULT 'aguardando' CHECK(estado IN ('aguardando','retirada','atendida'))
);
CREATE UNIQUE INDEX espera_unica ON espera(ocorrencia,paciente) WHERE estado='aguardando';
GRANT SELECT,INSERT ON recursos,servicos,bloqueios,series,ocorrencias,reservas,espera TO essencial_api;
GRANT UPDATE(ativo) ON bloqueios TO essencial_api;
GRANT UPDATE(ativa) ON ocorrencias TO essencial_api;
GRANT UPDATE(estado,motivo) ON reservas TO essencial_api;
GRANT UPDATE(estado) ON espera TO essencial_api;
