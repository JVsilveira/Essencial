-- Up Migration
CREATE TABLE fichas (
 reserva uuid REFERENCES reservas,
 versao int CHECK (versao>0),
 autor uuid NOT NULL REFERENCES contas,
 plano text NOT NULL,
 objetivos text NOT NULL,
 atendimento text NOT NULL,
 evolucao text NOT NULL,
 intercorrencias text NOT NULL,
 criada timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(reserva,versao)
);
CREATE TABLE revisoes (
 reserva uuid, versao int, momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(reserva,versao),
 FOREIGN KEY(reserva,versao) REFERENCES fichas
);
CREATE TABLE conclusoes (
 reserva uuid PRIMARY KEY,
 versao int NOT NULL,
 assinatura text NOT NULL,
 momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(reserva,versao) REFERENCES revisoes
);
CREATE TABLE adendos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reserva uuid NOT NULL REFERENCES conclusoes,
 autor uuid NOT NULL REFERENCES contas,
 justificativa text NOT NULL,
 complemento text NOT NULL,
 assinatura text NOT NULL,
 momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(reserva,autor,assinatura)
);
CREATE INDEX adendos_reserva ON adendos(reserva);
CREATE INDEX reservas_paciente ON reservas(paciente);
GRANT SELECT,INSERT ON fichas,revisoes,conclusoes,adendos TO essencial_api;
