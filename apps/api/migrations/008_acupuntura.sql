-- Up Migration
ALTER TABLE fichas
 ADD COLUMN relato text,
 ADD COLUMN tecnica text,
 ADD COLUMN pontos text,
 ADD COLUMN duracao integer CHECK(duracao > 0),
 ADD COLUMN materiais text,
 ADD COLUMN lote text,
 ADD COLUMN retorno text;

-- Aplicações anteriores não informam a fase da coleta.
ALTER TABLE avaliacoes
 DROP CONSTRAINT avaliacoes_reserva_instrumento_objetivo_contexto_key,
 ADD COLUMN coleta text NOT NULL DEFAULT 'sessao' CHECK(coleta IN ('sessao','antes','depois')),
 ADD UNIQUE(reserva,instrumento,objetivo,contexto,coleta);
