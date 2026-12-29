-- Up Migration
CREATE TABLE instrumentos (
 id text PRIMARY KEY,
 nome text NOT NULL,
 versao int NOT NULL,
 finalidade text NOT NULL,
 licenca text NOT NULL,
 aprovacao text NOT NULL,
 unidade text NOT NULL,
 direcao text NOT NULL CHECK(direcao IN ('menor','maior')),
 minimo int NOT NULL,
 maximo int NOT NULL CHECK(maximo>minimo),
 precisao int NOT NULL CHECK(precisao BETWEEN 0 AND 2),
 ausencia text NOT NULL CHECK(ausencia IN ('sem medida','obrigatoria')),
 formula text NOT NULL CHECK(formula IN ('identidade','media')),
 UNIQUE(nome,versao)
);
INSERT INTO instrumentos VALUES
 ('d1','Dificuldade',1,'Dificuldade percebida na tarefa','Fictícia local','Ensaio fictício','pontos','menor',0,10,0,'sem medida','identidade'),
 ('d2','Dificuldade',2,'Dificuldade em duas tentativas','Fictícia local','Ensaio fictício','pontos','menor',0,10,1,'sem medida','media'),
 ('c1','Facilidade',1,'Facilidade percebida na tarefa','Fictícia local','Ensaio fictício','pontos','maior',0,10,0,'obrigatoria','identidade');

CREATE TABLE avaliacoes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reserva uuid NOT NULL REFERENCES reservas,
 instrumento text NOT NULL REFERENCES instrumentos,
 objetivo text NOT NULL,
 contexto text NOT NULL,
 UNIQUE(reserva,instrumento,objetivo,contexto)
);
CREATE TABLE leituras (
 avaliacao uuid REFERENCES avaliacoes,
 revisao int CHECK(revisao>0),
 autor uuid NOT NULL REFERENCES contas,
 momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 respostas numeric[] NOT NULL,
 resultado numeric,
 meta numeric,
 reavaliacao date,
 interpretacao text NOT NULL,
 justificativa text NOT NULL,
 PRIMARY KEY(avaliacao,revisao)
);
GRANT SELECT ON instrumentos TO essencial_api;
GRANT SELECT,INSERT ON avaliacoes,leituras TO essencial_api;
