-- Up Migration
CREATE ROLE essencial_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE TABLE contas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 login text UNIQUE NOT NULL,
 ativa boolean NOT NULL DEFAULT true,
 funcoes text[] NOT NULL DEFAULT '{}',
 senha text,
 convite text,
 validade timestamptz,
 segredo text NOT NULL,
 passo bigint NOT NULL DEFAULT -1,
 recuperacao text
);
CREATE TABLE sessoes (
 token text PRIMARY KEY,
 conta uuid NOT NULL REFERENCES contas,
 criada timestamptz NOT NULL DEFAULT now(),
 atividade timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE tentativas (
 chave text PRIMARY KEY,
 inicio timestamptz NOT NULL DEFAULT now(),
 total integer NOT NULL DEFAULT 1
);
CREATE TABLE habilitacoes (
 profissional uuid REFERENCES contas,
 modalidade text CHECK (modalidade IN ('pilates','acupuntura','fisioterapia')),
 PRIMARY KEY(profissional,modalidade)
);
CREATE TABLE vinculos (
 profissional uuid,
 modalidade text,
 paciente uuid,
 PRIMARY KEY(profissional,modalidade,paciente),
 FOREIGN KEY(profissional,modalidade) REFERENCES habilitacoes ON DELETE CASCADE
);
CREATE TABLE auditoria (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 autor uuid REFERENCES contas,
 acao text NOT NULL,
 alvo uuid,
 resultado text NOT NULL CHECK (resultado IN ('permitido','recusado')),
 detalhe text
);
GRANT SELECT ON instalacao, auditoria, contas, habilitacoes, vinculos TO essencial_api;
GRANT UPDATE (ativa,funcoes,senha,convite,validade,segredo,passo,recuperacao) ON contas TO essencial_api;
GRANT SELECT,INSERT,UPDATE,DELETE ON sessoes,tentativas TO essencial_api;
GRANT INSERT (autor,acao,alvo,resultado,detalhe) ON auditoria TO essencial_api;
