-- Up Migration
ALTER TABLE fichas ADD COLUMN recursos text, ADD COLUMN adaptacoes text,
 ADD COLUMN resposta text, ADD COLUMN observacoes text, ADD COLUMN proxima_avaliacao text;

CREATE TABLE sequencias_pilates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 autor uuid NOT NULL REFERENCES contas,
 nome text NOT NULL CHECK(length(nome) BETWEEN 1 AND 80),
 atividades text NOT NULL CHECK(length(atividades) BETWEEN 1 AND 4000),
 UNIQUE(autor,nome)
);
GRANT SELECT,INSERT ON sequencias_pilates TO essencial_api;
