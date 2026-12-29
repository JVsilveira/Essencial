-- Up Migration
CREATE TABLE contratos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 paciente uuid NOT NULL REFERENCES pacientes,
 tipo text NOT NULL CHECK(tipo IN ('avulso','pacote','mensalidade')),
 inicio date NOT NULL, fim date NOT NULL CHECK(fim>=inicio),
 modalidades text[] NOT NULL,
 creditos int NOT NULL CHECK(creditos BETWEEN 1 AND 365),
 valor int NOT NULL CHECK(valor BETWEEN 1 AND 100000000),
 desconto int NOT NULL CHECK(desconto>=0),
 politica int NOT NULL CHECK(politica>0),
 cobrar_falta boolean NOT NULL,
 autor uuid NOT NULL REFERENCES contas,
 criado timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE movimentos_sessao (
 reserva uuid PRIMARY KEY REFERENCES reservas,
 contrato uuid REFERENCES contratos,
 unidades int NOT NULL CHECK(unidades IN (-1,0)),
 motivo text NOT NULL,
 autor uuid REFERENCES contas,
 momento timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX consumo_contrato ON movimentos_sessao(contrato);
CREATE VIEW saldos_sessao AS
 SELECT c.*, c.creditos+coalesce((SELECT sum(unidades) FROM movimentos_sessao WHERE contrato=c.id),0) saldo
 FROM contratos c;
CREATE VIEW eventos_sessao AS
 SELECT r.id reserva,r.paciente,r.reposicao,s.modalidade,lower(r.periodo) inicio,
 CASE WHEN r.estado='falta' THEN 'falta' ELSE 'realizada' END evento
 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
 WHERE r.estado='falta' OR EXISTS(SELECT 1 FROM conclusoes WHERE reserva=r.id);
CREATE VIEW pendencias_sessao AS
 SELECT e.*,d.nome,CASE WHEN EXISTS(SELECT 1 FROM contratos c WHERE c.paciente=e.paciente AND e.modalidade=ANY(c.modalidades))
 THEN 'Confira vigência, saldo ou contratos simultâneos' ELSE 'Sem cobertura da modalidade' END motivo
 FROM eventos_sessao e JOIN cadastros d ON d.id=e.paciente
 WHERE NOT EXISTS(SELECT 1 FROM movimentos_sessao m WHERE m.reserva=e.reserva);

CREATE FUNCTION consumir_sessao() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 evento_atual eventos_sessao;
 contrato_atual saldos_sessao;
 origem movimentos_sessao;
 dia date;
BEGIN
 IF TG_TABLE_NAME='reservas' THEN
   IF NEW.estado<>'falta' THEN RETURN NEW; END IF;
   SELECT * INTO evento_atual FROM eventos_sessao WHERE reserva=NEW.id;
 ELSE
   SELECT * INTO evento_atual FROM eventos_sessao WHERE reserva=NEW.reserva;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(evento_atual.paciente::text,10));
 dia := (evento_atual.inicio AT TIME ZONE current_setting('essencial.fuso',true))::date;
 IF evento_atual.reposicao IS NOT NULL THEN
   SELECT * INTO origem FROM movimentos_sessao WHERE reserva=evento_atual.reposicao;
   IF NOT FOUND AND EXISTS(SELECT 1 FROM eventos_sessao WHERE reserva=evento_atual.reposicao) THEN RETURN NEW; END IF;
   IF origem.unidades=-1 THEN
     INSERT INTO movimentos_sessao(reserva,contrato,unidades,motivo)
       VALUES(evento_atual.reserva,origem.contrato,0,'Reposição coberta');
     RETURN NEW;
   END IF;
 END IF;
 SELECT * INTO contrato_atual FROM saldos_sessao
 WHERE paciente=evento_atual.paciente AND dia BETWEEN inicio AND fim AND evento_atual.modalidade=ANY(modalidades)
 AND (saldo>0 OR (evento_atual.evento='falta' AND NOT cobrar_falta));
 IF NOT FOUND OR EXISTS(SELECT 1 FROM saldos_sessao WHERE paciente=evento_atual.paciente
 AND id<>contrato_atual.id AND dia BETWEEN inicio AND fim AND evento_atual.modalidade=ANY(modalidades)
 AND (saldo>0 OR (evento_atual.evento='falta' AND NOT cobrar_falta))) THEN RETURN NEW; END IF;
 INSERT INTO movimentos_sessao(reserva,contrato,unidades,motivo)
 VALUES(evento_atual.reserva,contrato_atual.id,
 CASE WHEN evento_atual.evento='falta' AND NOT contrato_atual.cobrar_falta THEN 0 ELSE -1 END,evento_atual.evento);
 RETURN NEW;
END $$;
CREATE TRIGGER concluir_credito AFTER INSERT ON conclusoes FOR EACH ROW EXECUTE FUNCTION consumir_sessao();
CREATE TRIGGER falta_credito AFTER UPDATE OF estado ON reservas FOR EACH ROW EXECUTE FUNCTION consumir_sessao();

CREATE TABLE caixas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nome text UNIQUE NOT NULL,
 autor uuid NOT NULL REFERENCES contas
);
CREATE TABLE titulos (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 caixa uuid NOT NULL REFERENCES caixas, contrato uuid REFERENCES contratos,
 parcela int, fornecedor text, categoria text,
 vencimento date NOT NULL, valor int NOT NULL CHECK(valor BETWEEN 1 AND 100000000),
 autor uuid NOT NULL REFERENCES contas,
 UNIQUE(contrato,parcela),
 CHECK((contrato IS NOT NULL AND parcela IS NOT NULL AND fornecedor IS NULL AND categoria IS NULL)
 OR (contrato IS NULL AND parcela IS NULL AND fornecedor IS NOT NULL AND categoria IS NOT NULL))
);
CREATE TABLE movimentos_caixa (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 titulo uuid NOT NULL REFERENCES titulos, dia date NOT NULL,
 valor int NOT NULL CHECK(valor<>0), meio text NOT NULL, referencia text NOT NULL,
 autor uuid NOT NULL REFERENCES contas, momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 original uuid UNIQUE REFERENCES movimentos_caixa, justificativa text,
 aprovador uuid REFERENCES contas, revisao_pendente boolean NOT NULL DEFAULT false,
 CHECK((valor>0 AND original IS NULL) OR (valor<0 AND original IS NOT NULL AND justificativa IS NOT NULL AND aprovador IS NOT NULL))
);
CREATE INDEX pagamentos_titulo ON movimentos_caixa(titulo);
CREATE TABLE revisoes_estorno (
 movimento uuid PRIMARY KEY REFERENCES movimentos_caixa, autor uuid NOT NULL REFERENCES contas,
 momento timestamptz NOT NULL DEFAULT clock_timestamp(), parecer text NOT NULL
);
CREATE TABLE conferencias (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), caixa uuid NOT NULL REFERENCES caixas,
 dia date NOT NULL, apurado bigint NOT NULL, informado bigint NOT NULL,
 motivo text NOT NULL, fechado boolean NOT NULL, autor uuid NOT NULL REFERENCES contas,
 momento timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX fechamento_unico ON conferencias(caixa,dia) WHERE fechado;
CREATE TABLE operacoes_financeiras (
 autor uuid NOT NULL REFERENCES contas, chave uuid NOT NULL, resumo text NOT NULL,
 resultado uuid NOT NULL, momento timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(autor,chave)
);
CREATE VIEW saldos_titulo AS
 SELECT t.*, t.valor-coalesce(sum(m.valor),0) aberto, bool_or(m.valor<0) estornado,
 CASE WHEN t.contrato IS NULL THEN -1 ELSE 1 END sinal
 FROM titulos t LEFT JOIN movimentos_caixa m ON m.titulo=t.id GROUP BY t.id;
GRANT SELECT,INSERT ON contratos,movimentos_sessao,caixas,titulos,movimentos_caixa,revisoes_estorno,conferencias,operacoes_financeiras TO essencial_api;
GRANT SELECT ON saldos_sessao,eventos_sessao,pendencias_sessao,saldos_titulo TO essencial_api;
CREATE TABLE pedidos_estorno (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), original uuid UNIQUE NOT NULL REFERENCES movimentos_caixa,
 autor uuid NOT NULL REFERENCES contas, justificativa text NOT NULL,
 momento timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT SELECT,INSERT ON pedidos_estorno TO essencial_api;
