-- Up Migration
ALTER TABLE fichas ADD COLUMN fisioterapia jsonb;
CREATE INDEX fichas_fisioterapia ON fichas(reserva,versao) WHERE fisioterapia IS NOT NULL;
