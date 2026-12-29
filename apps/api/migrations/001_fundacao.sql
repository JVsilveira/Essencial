-- Up Migration
CREATE TABLE instalacao (
  unica boolean PRIMARY KEY DEFAULT true CHECK (unica),
  criada_em timestamptz NOT NULL DEFAULT now()
);
INSERT INTO instalacao DEFAULT VALUES;
