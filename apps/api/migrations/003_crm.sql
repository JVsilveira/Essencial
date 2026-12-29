-- Up Migration
CREATE TABLE cadastros (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 nome text NOT NULL,
 busca text NOT NULL,
 telefone text NOT NULL,
 origem text NOT NULL,
 horario text NOT NULL,
 responsavel uuid NOT NULL REFERENCES contas,
 acao text NOT NULL,
 retorno date NOT NULL,
 contato text NOT NULL,
 telefone_contato text NOT NULL,
 representante text NOT NULL,
 representacao text NOT NULL,
 aviso text NOT NULL,
 divulgacao text NOT NULL,
 estado text NOT NULL DEFAULT 'ativo' CHECK (estado IN ('ativo','pausado','arquivado')),
 versao integer NOT NULL DEFAULT 1
);
CREATE INDEX cadastro_busca ON cadastros(busca);
CREATE INDEX cadastro_telefone ON cadastros(telefone);
CREATE TABLE pacientes (
 id uuid PRIMARY KEY REFERENCES cadastros,
 convertido timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE pedidos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 cadastro uuid NOT NULL REFERENCES cadastros,
 tipo text NOT NULL CHECK (tipo IN ('acesso','correcao')),
 solicitante text NOT NULL,
 prazo date NOT NULL,
 responsavel uuid NOT NULL REFERENCES contas,
 verificacao text,
 concluido boolean NOT NULL DEFAULT false
);
CREATE TABLE historico (
 numero bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 cadastro uuid NOT NULL REFERENCES cadastros,
 pedido uuid REFERENCES pedidos,
 autor uuid NOT NULL REFERENCES contas,
 momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 evento text NOT NULL
);
GRANT SELECT, INSERT ON cadastros,pacientes,pedidos,historico,vinculos TO essencial_api;
GRANT INSERT ON habilitacoes TO essencial_api;
GRANT UPDATE ON cadastros TO essencial_api;
GRANT UPDATE(verificacao,concluido) ON pedidos TO essencial_api;
