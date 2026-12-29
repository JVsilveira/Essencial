# Essencial · Validação V1 · 29/12/2026

**Resultado da etapa 12.** Dois bloqueios impedem completar a rotina pela interface. O cadastro convertido aceita apenas o primeiro vínculo e a tela de caixa envia um campo incompatível com a API. O ensaio prosseguiu com duas intervenções identificadas abaixo. Uso restrito aos dados fictícios.

**Aprovado localmente** identifica comportamento observado. **Falhou** indica uma divergência reproduzida. **Não testado** indica ausência de evidência. **Depende de validação externa** exige decisão ou verificação fora deste ensaio. As prioridades e os responsáveis abaixo são propostas para revisão.

## Como repetir em ambiente limpo

Node 26.15.1, npm 12.2.3, PostgreSQL 18.7, Vite 7.3.8, Chromium headless e Playwright local. Fuso America/Sao_Paulo. Use uma cópia limpa do projeto sem arquivos de acesso, com dependências instaladas por `npm ci`. Use somente portas locais livres 55432, 3000 e 5173. O PostgreSQL deve rodar como usuário comum. O ensaio precisa dos utilitários PostgreSQL no PATH e de Playwright com Chromium instalado. A execução usou uma instalação separada de Playwright e um binário local indicado por `CHROMIUM_PATH`.

```bash
# Na raiz da cópia, em Bash, com .env.test e .env.test.acesso ausentes
set -eu
umask 077
test ! -e .env.test
test ! -e .env.test.acesso
npm ci
npm install --no-save --package-lock=false playwright
node_modules/.bin/playwright install chromium
export PGDATA=$(mktemp -d)
export PGPASSWORD=$(openssl rand -hex 24)
export PGHOST=127.0.0.1 PGPORT=55432 PGUSER=essencial
printf 'POSTGRES_PASSWORD=%s\nCLINIC_TIMEZONE=America/Sao_Paulo\n' "$PGPASSWORD" > .env.test
printf '%s\n' "$PGPASSWORD" > "$PGDATA/pw"
initdb -D "$PGDATA" -U essencial --pwfile="$PGDATA/pw" -A scram-sha-256 -E UTF8
rm "$PGDATA/pw"
pg_ctl -D "$PGDATA" -l "$PGDATA/pg.log" -o "-k $PGDATA -h 127.0.0.1 -p 55432" start
createdb essencial_test
npm run migrate:test
npm run migrate:test
npm run preparar:test
npm run typecheck
npm run lint
npm run build
npm test
export TSX_TSCONFIG_PATH=apps/api/tsconfig.json ESSENCIAL_ASSINATURA=simulacao
node --env-file=.env.test --import tsx tests/v1/ensaio.mjs
node --env-file=.env.test --import tsx tests/v1/perfis.mjs
node --env-file=.env.test --import tsx tests/v1/indisponibilidade.mjs
bash tests/v1/recuperar.sh
pg_ctl -D "$PGDATA" -m fast stop
```

Os roteiros iniciam a API de teste e o Vite quando necessário. A agenda espera o horário da falta, por cerca de 18 a 78 segundos por largura. Execute longe da virada do dia. O ensaio espera as duas falhas conhecidas e interrompe se o comportamento mudar. Depois de uma correção, atualize as expectativas e retire as intervenções. O script de indisponibilidade confere o diretório da instância antes de pará-la. Ao terminar, descarte a pasta temporária e a cópia de ensaio. Para repetir apenas a suíte, use o serviço `test` do README.

## Evidências por requisito

| Etapa | Resultado | Evidência local |
| --- | --- | --- |
| 00 | Aprovado localmente | Protótipo em 390 × 850 com toque e 1280 × 850. Quatro visitas em 02, 03, 16 e 30/03. Presença, conclusão, retorno à data, gráfico e caixa. Decisões em DECISOES.md. |
| 01 | Aprovado localmente | Instalação vazia, 10 migrações e zero na repetição. API e Vite comunicaram. Verificar conexão retornou 200, 503 após parada real e 200 após reinício. |
| 02 | Aprovado localmente | MFA inválido, recuperação, desligamento, revogação, tentativa de autoelevação, origem recusada, proteção da auditoria e inatividade de 16 minutos em acesso.test.ts. Expiração absoluta após simular nove horas no navegador. |
| 03 | Aprovado localmente em cadastro. Falhou em múltiplos vínculos | CRM com conversão concorrente, nomes com acento, homônimos e resposta administrativa sem campos clínicos. A segunda modalidade exige intervenção descrita abaixo. |
| 04 | Aprovado localmente | Oito terças e quintas no período de quatro semanas, bloqueio resolvido e uma remarcação. Duas recepções disputaram a última vaga, uma venceu. Sobreposição parcial e modalidade concorrente em agenda.test.ts. |
| 05 | Aprovado localmente | Conclusão única, revisão, original preservado, adendo, histórico e cópia autorizada. Troca de paciente e profissional sem vínculo recusadas. |
| 06 | Aprovado localmente | Em prontuario.test.ts, 7, 4, 5 com −2 desde o início e +1 desde a anterior. Direção inversa, zero, ausência, limite, versão e adendo. A falta ficou sem medida. |
| 07 | Aprovado localmente | Turma de três vagas, quatro interessados, cancelamento, fila, falta e duas conclusões individuais. Isolamento entre participantes, série futura e aula individual em agenda.test.ts. |
| 08 | Aprovado localmente | Duas visitas, comparação entre momentos equivalentes e medida posterior ausente. Recusa sem habilitação e conflito no preparo. Marcador clínico ausente da agenda, cobrança e ficha alheia. |
| 09 | Aprovado localmente | Duas metas por lado, três avaliações, piora à esquerda, justificativa, continuidade ao atingir a meta, alta explícita, novo episódio e adendo anterior. |
| 10 | Aprovado localmente na API. Falhou na tela | Contrato de oito sessões por R$ 800, duas parcelas, três sessões e R$ 400 pagos. Restaram cinco sessões e R$ 400. Baixa simultânea, estorno, falta, reposição, modalidade incompatível, fechamento e restrição da recepção. |
| 11 | Aprovado localmente | Turma parcial com ocupação 10/12, faltas 5/10, conversão 5/5, pacotes 5/10 e reavaliações 5/5. Período vazio, grupos pequenos, troca de visão, expiração e falha isolada de Faltas com nova tentativa. |
| 12 | Falhou no percurso integral pela interface | As três modalidades usaram um único identificador após intervenção. O fechamento exigiu correção manual da requisição. A restauração, a contenção e o pedido de cópia foram exercitados localmente. |

A suíte `npm test` passou em 9/9. Typecheck, lint, build e verificação sintática do protótipo passaram. Os testes de integração usam PostgreSQL real e sessões sintéticas. O navegador ativou uma conta por convite e TOTP, com funções acumuladas e habilitações preparadas na base. O roteiro da agenda usa uma sala de capacidade um e serviços fictícios cadastrados pela API. A assinatura é simulada.

## Percurso de Ana e falhas reproduzíveis

1. Em Relacionamento, buscar e criar duas pessoas com o mesmo nome, telefones terminados em 0 e 1, origem Instagram, horário à noite e ação Enviar horários. Confirmar que são pessoas distintas. Converter ambas para Pilates. Abrir o cadastro terminado em 0 e registrar pedido de acesso da titular. Confirmar identidade em simulação.
2. **Falhou · P1 · Engenharia e Aline.** Com o profissional habilitado nas três modalidades, o cadastro convertido perde a ação de conversão. Repetir `POST /api/acesso/crm/converter` com o mesmo alvo, profissional, nova modalidade e confirmação vazia. Acupuntura e Fisioterapia retornam 403. A rota só reconhece um vínculo existente. Risco de recriar pacientes e fragmentar históricos. O ensaio inseriu os dois vínculos em PostgreSQL para o mesmo paciente. Retestar a inclusão autorizada e a auditoria sem novo cadastro.
3. Contratar oito sessões de Pilates por R$ 800 em duas parcelas, com débito de falta. Reservar a vaga única de hoje. A prévia do homônimo no mesmo horário devolveu Sem vagas. Criar uma visita de Acupuntura e três de Fisioterapia. Após o início da aula, registrar falta, repor e confirmar as cinco chegadas. O ensaio usou datas futuras para as visitas seguintes, com chegadas antecipadas aceitas pelo sistema. Aline deve decidir a regra de antecipação.
4. Salvar, revisar e concluir as cinco fichas. Na Fisioterapia, usar uma medida fictícia com 7, 4 e 5, menor sendo melhor, justificar a alteração do plano e conferir −2 e +1. Adicionar adendo à Acupuntura. Gerar cópia JSON dos concluídos, conferir identidade e conteúdo, retirar o vínculo do homônimo na base de teste e repetir a solicitação com seu identificador. A API devolveu 403. Concluir o pedido no CRM. Nenhum documento saiu do navegador.
5. Registrar R$ 200 na primeira parcela. A automação descartou a resposta depois do processamento, preservou o valor no formulário e repetiu a baixa. Um movimento, R$ 200 em aberto na primeira parcela, R$ 600 a receber no total e sete sessões. A falta debitou um crédito e a reposição usou o mesmo crédito. O contrato cobre apenas Pilates.
6. **Falhou · P1 · Engenharia e financeiro.** Em Caixa, abrir Conciliação e fechamento, selecionar a conta, informar R$ 200, escolher Fechar até esta data e registrar. HTTP 403 nas duas larguras. O formulário envia `valor` com 20000 centavos. A API exige `informado`. Reenviar pelo navegador com o nome correto e os demais campos preservados permitiu fechar. Risco de período permanecer aberto. Retestar conciliação, fechamento, divergência e bloqueio de lançamentos pelo formulário.
7. Alternar Caixa e Rotina, filtrar Pilates, provocar 503 apenas em Faltas e repetir a consulta. Envelhecer a sessão em nove horas e solicitar pacientes. HTTP 401, retorno ao login, cookie removido e conteúdo clínico ausente do DOM.

## Segurança, incidente e recuperação

**Aprovado localmente.** O roteiro de perfis fez 40 verificações diretas. Cada função teve oito chamadas. A recepção acessou CRM e saldo. O profissional sem vínculo recebeu lista vazia e teve histórico e cópia negados. Financeiro e gestão acessaram a visão financeira, com escopos distintos. Gestão acessou Faltas. A técnica acessou auditoria. As demais combinações ensaiadas retornaram 403. O navegador verificou foco visível após Tab e largura em pontos do fluxo. O marcador fictício apareceu na cópia autorizada e ficou ausente do console, erros da página, URLs, auditoria, logs PostgreSQL examinados e cookies. Storage local e de sessão, IndexedDB e Cache Storage ficaram vazios. A inspeção se limitou ao contexto de navegador e aos registros examinados.

**Incidente simulado V1-01.** Hipótese de sessão profissional comprometida. A técnica desligou a conta de teste e a sessão anterior recebeu 401. A auditoria registrou a ação permitida e as recusas. Evidência preservada neste relatório por resultado, sem identificadores ou conteúdo clínico. A tentativa de acessar registro alheio foi bloqueada. O cenário não demonstrou divulgação. Nenhum envio externo foi feito. Em caso real, a clínica deve preservar os eventos originais, delimitar pessoas e dados afetados, avaliar risco e registrar a decisão de comunicação com assessoria jurídica.

**Pedido de cópia.** A recepção registrou o pedido, simulou a conferência da titular e acompanhou a conclusão. O profissional vinculado gerou o JSON. A verificação de identidade foi uma ação de ensaio. Conferência documental real, representação, entrega segura e prazo dependem da clínica.

**Recuperação.** Com a aplicação parada e sem escritas concorrentes, o roteiro gerou um dump em formato customizado. **Aprovado localmente.** O último ensaio restaurou 1.451 registros de 36 tabelas, com primeira leitura em 160 ms e comparação concluída em 220 ms. Todas as contagens e resumos coincidiram. Incluídos 24 cadastros, 22 pacientes, 65 reservas, 30 conclusões, quatro adendos, nove movimentos de caixa e 775 eventos de auditoria. O relógio começou antes da criação de outra base no mesmo cluster. A primeira leitura da instalação encerrou a medição de retorno. Depois, comparou a contagem e o resumo MD5 das linhas JSON ordenadas de cada tabela pública. A base restaurada e o arquivo temporário foram descartados. A medida abrange o restauro local e exclui o tempo de criação do backup, a recuperação de chaves, a troca de ambiente e o retorno da aplicação sobre a base restaurada.

## Roteiro curto para Aline

Na cópia de demonstração, abrir `prototipo/index.html`, cadastrar Ana, confirmar presença, concluir as quatro visitas e voltar à agenda após cada uma. Conferir o gráfico de 7, 4 e 5 e a primeira parcela no caixa. Em seguida, na aplicação local, usar somente contas de ensaio, criar duas Anas com finais diferentes e conferir a advertência. Converter uma para Pilates, conferir o saldo e tentar acrescentar outra modalidade. No Financeiro, conferir a baixa parcial e reproduzir a falha de fechamento. Registrar dúvidas sobre falta, reposição, metas, assinatura e dados necessários em cada tela.

Para a demonstração manual, seguir o README em instalação descartável própria. Preparar os arquivos de ambiente e executar `docker compose up -d --wait db`, `npm run migrate`, `npm run preparar` e os convites individuais descritos no README. Em terminais separados, executar `ESSENCIAL_ASSINATURA=simulacao npm run dev:api` e `npm run dev:web`. Abrir http://127.0.0.1:5173. Atribuir funções e habilitações pela conta técnica. Encerrar os processos e parar o serviço ao fim. O volume local persiste após a parada.

## Pendências da seção 07

| Prioridade e responsável proposto | Estado | Verificação pendente e risco |
| --- | --- | --- |
| P1 · Engenharia, Aline e financeiro | Falhou | Corrigir ambos os bloqueios e repetir o percurso sem intervenções. Conferir identificação de homônimos nas cobranças e política de chegada antecipada. |
| P1 · Aline e equipe | Depende de validação externa | Aprovar fluxos, perfis, formulários, capacidade, intervalos, faltas, reposição, descontos, renovação, indicadores e critérios de divulgação. Confirmar município, equipe, habilitações e existência de legados. |
| P1 · Responsável técnico e assessoria jurídica | Depende de validação externa | Validar instrumentos, licenças, escalas, interpretação, registro profissional, assinatura, adendos, supervisão e enquadramento do software. Definir guarda, descarte, aviso, direitos e entrega da cópia. |
| P1 · Contabilidade e Aline | Depende de validação externa | Conferir documentos fiscais, regime, prazos, conciliação e revisão de estornos. |
| P1 · Segurança independente e engenharia | Não testado | Revisar ASVS, dependências e segredos. Avaliar segurança de forma independente, corrigir e retestar achados críticos e altos. Verificar TLS, privacidade da infraestrutura, chaves, recuperação de MFA, alertas e proteção de exportações. |
| P1 · Infraestrutura | Não testado | Ensaiar cópia imutável em ambiente separado, recuperação pontual, chaves e retomada completa. Medir perda máxima proposta de 15 minutos e retorno em quatro horas. |
| P1 · Controlador e assessoria jurídica | Depende de validação externa | Validar comunicação à ANPD e titulares quando aplicável, prazo geral de três dias úteis, exceções e guarda mínima de cinco anos inclusive para incidentes sem comunicação, conforme referências do planejamento. |
| P2 · Engenharia e recepção | Não testado | Aparelho físico, contraste medido, leitor de tela, percurso integral por teclado, dois atendentes em estações distintas e continuidade do trabalho durante indisponibilidade. |
| P1 · Aline e responsáveis pela operação | Depende de validação externa | Registrar pareceres, responsáveis, contingência e critérios de interrupção. Treinar equipe restrita, definir conferência diária de agenda, prontuários e caixa e registrar decisão da clínica antes de qualquer uso real. |

P1 bloqueia o avanço para um piloto. P2 pede verificação adicional antes do aceite. O ensaio termina na etapa 12.
