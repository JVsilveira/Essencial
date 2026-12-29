# 28/12/2026 | Etapa 00 · Produto e UX

Planejamento 0.2 e índice conferidos. Diário novo. Git não reconheceu o diretório como repositório. Entrega local em prototipo/index.html, estilo.css e app.js. Perguntas e hipóteses em docs/DECISOES.md.

## Reprodução

Abra prototipo/index.html diretamente no navegador. Cadastre Ana e marque a avaliação. Em cada data, confirme a presença, abra o prontuário e conclua o atendimento. Use o gráfico e o caixa, volte à agenda e siga o botão de próximo atendimento. A sequência é 02/03, 03/03, 16/03 e 30/03. A recepção pode confirmar presença antes de retornar à visão de Aline. Encerrar simulação reinicia os dados.

## Verificação

- `node --check prototipo/app.js` passou.
- `node /tmp/essencial.cjs` com Playwright e Chromium local passou em 390 × 850 com toque emulado e 1280 × 850 com teclado. O roteiro temporário usou o Chromium disponível em cache com execução autorizada fora do isolamento após bloqueio de inicialização.
- Confirmados os quatro atendimentos, retorno à data em cada percurso, ausência de rolagem horizontal nas ações verificadas, restrição de telas na recepção, rejeição de 11 na escala, recuperação do rascunho e reinício.
- Última medida 5, diferença de −2 desde o início e +1 desde a anterior. Após uma aula e uma parcela, sete sessões e R$ 400 a receber.

A agenda usa datas fixas e a troca de perfil é demonstrativa. Dados em memória, sem serviços externos. Pendentes o aceite de Aline, a revisão visual do perfil, as decisões clínicas e fiscais e a verificação em aparelho físico. Trabalho encerrado na etapa 00.

## Revisão visual da etapa 00

Ajustados prototipo/estilo.css e prototipo/app.js. Cabeçalho verde-petróleo, símbolo de folha provisório, navegação sublinhada, mensagem fictícia de Ana em destaque, agenda com horários destacados e valores sobre os pontos do gráfico. Conferidas capturas do contato em ambas as larguras. Repetidos `node --check prototipo/app.js` e `node /tmp/essencial.cjs` com sucesso. A identidade visual segue pendente de validação com Aline.

# 29/12/2026 | Etapa 01 · Fundação técnica

Conferidos planejamento, índice, etapa 00 e protótipo. `node --check prototipo/app.js` passou. Git não reconheceu o diretório como repositório. A aprovação da clínica permanece pendente.

## Entrega

- `apps/api` com NestJS, REST, OpenAPI, configuração validada e respostas públicas de erro. A consulta de disponibilidade exige o registro de instalação criado pela migração.
- `apps/web` com React, Vite e componentes de layout, painel e botão. A tela de conexão usa o cabeçalho, a folha e as cores do protótipo.
- `compose.yaml`, exemplos de ambiente, TypeScript estrito, ESLint, `tests/api.test.ts`, workspaces npm e lockfile. Comandos e URLs no README.
- Escolhido node-pg-migrate pelo histórico de execução, bloqueio concorrente e suporte a SQL. Apenas avanço. O serviço test usa tmpfs e porta própria. A tentativa `npm run migrate -- reset` foi recusada.

## Versões e verificações

Node.js 26.15.1, npm 12.2.3, TypeScript 6.0.3, React 19.3.1, Vite 7.3.8, NestJS 11.2.15, Swagger 11.4.8, pg 8.23.1, node-pg-migrate 9.0.1, ESLint 9.39.5, PostgreSQL 18.7, Docker CLI 29.10.2 e Compose 5.8.1.

- `docker compose --profile test config --quiet` passou. O socket Docker recusou acesso. Usei dois clusters temporários com initdb e pg_ctl nas portas do Compose. Ambos foram encerrados e descartados.
- `npm run migrate` e `npm run migrate:test` em bancos vazios aplicaram uma migração cada. A repetição aplicou zero. O banco local manteve uma linha em pgmigrations e uma em instalacao.
- `npm run dev:api` e `npm run dev:web` com Playwright e Chromium em 390 × 850 e 1280 × 850. Conexão pelo proxy, foco por Tab e largura conferidos. Após parar o banco, HTTP 503 com mensagem genérica. Após reiniciar, Enter no botão recuperou a conexão sem reiniciar a API.
- `npm ci --offline --no-audit`, `npm run typecheck`, `npm run lint`, `npm test` (2/2) e `npm run build` passaram. A configuração do executor de testes foi ajustada para usar os decoradores da API.
- `npm audit --omit=dev` retornou zero alertas após atualizar o migrador. A auditoria completa indicou oito alertas moderados na cadeia de desenvolvimento do typescript-eslint, minimatch e semver. O npm sinalizou fim de suporte ao ESLint 9.

Pendentes o ensaio com containers em máquina com acesso ao Docker, a revisão das ferramentas de desenvolvimento e o aceite da clínica. Encerrado na etapa 01.

# 29/12/2026 | Etapa 02 · Identidade e segurança

Conferidos planejamento, índice, instruções e fundação. Git indisponível neste checkout. A etapa 01 passou nos testes de conexão e OpenAPI. Trabalho limitado à etapa 02.

## Entrega e reprodução

A migração 002_acesso.sql cria contas, sessões, limites, habilitações, vínculos e trilha. Em apps/api/src, acesso.ts implementa os fluxos REST e OpenAPI, politica.ts centraliza matriz e auditoria, segredos.ts protege credenciais e preparar.ts e provisionar.ts cuidam da instalação local. Atualizados interface React, estilos, proxy, dependências e testes. O README descreve os convites e a ativação. SEGURANCA.md registra ameaças, responsáveis, chaves, acesso excepcional e restauração.

Execute npm run migrate e npm run preparar no banco local. Para o banco descartável, execute npm run migrate:test, npm run preparar:test e npm test. Use os comandos do README para criar duas contas fictícias, ativar o MFA e atribuir funções. A função técnica é exclusiva. A gestão só recebe direitos clínicos por atribuição profissional explícita, habilitação e vínculo. O acesso excepcional fica bloqueado.

## Evidências

- Docker recusou acesso ao socket. A configuração do Compose passou. Usei três clusters PostgreSQL 18.7 via initdb e pg_ctl em loopback. As duas migrações foram aplicadas em cada banco de aplicação. Os clusters e os arquivos temporários foram descartados. Os arquivos privados de acesso gerados permanecem no projeto.
- npm run typecheck, npm run lint, npm run build, node --check prototipo/app.js e npm audit --omit=dev passaram. A auditoria de dependências operacionais retornou zero alertas.
- npm test passou em 3/3. tests/acesso.test.ts cobre MFA inválido e repetido, recuperação verificada e de uso único, revogação, inatividade, desligamento, limite, CSRF, autoelevação, acesso direto, agenda própria, troca de paciente e modalidade, recusa e ausência de credenciais na trilha. O banco recusou UPDATE, DELETE e TRUNCATE da auditoria com SQLSTATE 42501.
- Chromium com Playwright em 390 × 850 com toque emulado e 1280 × 850 com teclado. Ativação, login, contas, auditoria, saída, foco, largura e conexão passaram. O ensaio ocorreu antes do ajuste final do arquivo de ambiente operacional.
- pg_dump e pg_restore em cluster isolado preservaram três contas, 39 eventos, um vínculo e duas migrações. O papel operacional permaneceu sem privilégios de alteração da trilha. Sessões eliminadas no destino. Chave e cópia temporárias descartadas.

## Pendências

Validar responsáveis, prazos e política excepcional com a clínica. Verificar aparelho físico, Docker, alertas, segregação de chaves, cópia imutável e recuperação pontual. Repetir autorização e auditoria nas rotas efetivas de cada módulo. A leitura, edição e exportação clínicas foram exercitadas como decisões da matriz sobre identificadores fictícios. Ensaio local encerrado na etapa 02.

# 29/12/2026 | Etapa 03 · Relacionamento e cadastro

Conferidos planejamento, índice, prompt 03, diário e dependência da etapa 02. Git indisponível neste checkout. Os três testes anteriores passaram antes da alteração.

## Entrega

- `apps/api/migrations/003_crm.sql` cria cadastros, pacientes, pedidos e histórico. O paciente usa o identificador do contato. A transação serializa a revisão de coincidências, cria o vínculo por modalidade e registra a conversão uma única vez.
- `apps/api/src/crm.ts` e `acesso.ts` implementam as rotas POST sob `/api/acesso/crm`, com sessão, origem, matriz, auditoria e OpenAPI. A administração técnica pode cadastrar habilitações em `/api/acesso/habilitar` para contas com função profissional.
- `apps/web/src/Crm.tsx`, `main.tsx` e `style.css` integram busca, cadastro, edição, pausa, retorno, conversão, arquivamento e pedidos. O histórico de cada pedido fica no próprio cartão. A saída da sessão desmonta o CRM.
- `tests/crm.test.ts` usa contas e sessões sintéticas. A suíte de acesso exercita a autenticação real com MFA local.

## Reprodução

Em banco local, execute `npm run migrate` e `npm run preparar`. Inicie `npm run dev:api` e `npm run dev:web` em terminais separados. Use o README para ativar contas fictícias de recepção e profissional. Na conta técnica, abra Contas, atribua as funções, consulte Contas novamente e use Habilitar modalidade para o profissional.

Na recepção, use Relacionamento, Buscar e Novo contato. Cadastre João Sá com telefone fictício de 11 dígitos e data da próxima ação. Busque por Joao Sa. Repita com outro telefone e confirme pessoas distintas. Abra um registro, pause, retome e converta selecionando o profissional. Registre um pedido, confirme a conferência de identidade e conclua. Arquive e reabra pela busca para consultar o histórico. A repetição da conversão é exercitada pela API em `npm test`.

## Verificação

- PostgreSQL 18.7 em dois clusters temporários de teste com initdb e pg_ctl na porta 55432. A migração 003 foi exercitada sobre a etapa 02. Após incluir o privilégio de inserção de habilitações, a instalação limpa aplicou três migrações e a repetição aplicou zero. `npm run migrate:test`, `npm run preparar:test` e `npm test` passaram. Os clusters foram encerrados e descartados.
- Quatro testes passaram. Duas requisições simultâneas retornaram o mesmo paciente com um vínculo e um evento de conversão. Homônimos e familiares com telefone compartilhado permaneceram separados. Busca com e sem acento, revisão de coincidências, edição concorrente, troca de paciente, habilitação, recusa de campos clínicos, respostas administrativas, pedidos e arquivamento conferidos.
- `npm run typecheck`, `npm run lint`, `npm run build` e `node --check prototipo/app.js` passaram.
- Playwright com Chromium local em 390 × 850 com toque emulado e 1280 × 850 com teclado. Ativação, busca, cadastro, conversão, pausa, retorno, pedido, verificação, conclusão, saída e largura conferidos. Roteiro temporário descartado.

## Decisões e pendências

Coincidências usam nome normalizado ou telefone e exigem confirmação explícita. A busca retorna até 100 registros. A recepção administra o cadastro e o responsável pelo pedido registra a conferência presencial e a conclusão. A representação fica protegida contra troca enquanto houver pedido aberto do representante. O arquivamento preserva a consulta e o atendimento de pedidos.

A versão v1 do aviso, as opções de representação e a autorização de divulgação são hipóteses locais. Validar conteúdo, finalidade, comprovação, prazos, retenção e responsáveis com a clínica e assessoria. A habilitação depende de conferência externa pela clínica. Pendente ensaio em aparelho físico. Encerrada a etapa 03.

# 29/12/2026 | Etapa 04 · Agenda

Conferidos planejamento, índice, prompt 04, diário, código e testes da etapa 03. Os quatro testes anteriores passaram antes da mudança. O diretório .git estava vazio e o Git não reconheceu o checkout.

## Entrega

- `apps/api/migrations/004_agenda.sql` cria recursos, serviços, bloqueios, séries, ocorrências, reservas e espera. As exclusões GiST protegem intervalos de profissional, sala, equipamento e paciente. Um bloqueio transacional consultivo do PostgreSQL por unidade serializa alterações e contagem das vagas.
- `apps/api/src/agenda.ts` e `acesso.ts` integram oito rotas POST sob `/api/acesso/agenda` ao OpenAPI, à sessão e à auditoria. A recepção administra a agenda. O profissional consulta a própria agenda com vínculo por modalidade. A prévia simula a gravação em savepoint e desfaz as mudanças até a confirmação. O servidor revalida a disponibilidade e o resumo da prévia a cada envio.
- `apps/web/src/Agenda.tsx`, `main.tsx` e `style.css` integram a consulta por dia ou sete dias, filtros, cadastros, prévia, ajuste de horário, remarcação, presença, ausência, cancelamento, reposição e espera. A remarcação preserva a reserva original e registra a sucessora.
- `tests/agenda.test.ts` cobre o fluxo administrativo, vínculos, conflitos, concorrência, histórico e permissões.

## Reprodução

Em banco local de ensaio, rode `npm run migrate` e `npm run preparar`. Inicie `npm run dev:api` e `npm run dev:web` em terminais separados. Use o README e a etapa 03 para ativar recepção e profissional, habilitar Pilates e converter um contato fictício com vínculo.

Na recepção, abra Agenda e Serviços, recursos e bloqueios. Cadastre uma sala de três vagas, equipamento de duas e Pilates com quatro vagas, 50 minutos e 10 de preparo. Bloqueie a sala em uma quinta futura das 18h às 19h. Registre um feriado em outra data. Escolha serviço, profissional, paciente e sala. Selecione uma terça futura, 18h, Repetir, terça e quinta, intervalo de uma semana e término 27 dias depois. Em Ver prévia, confira oito datas. Use 19h na quinta bloqueada, revise e confirme. Consulte a semana, escolha Remarcar uma data, altere o horário, reveja e confirme. A reserva anterior fica marcada como remarcada.

Para repetir o ensaio automatizado, use uma instância PostgreSQL descartável exclusiva na porta 55432 com essencial_test. Execute `npm run migrate:test`, `npm run preparar:test` e `npm test`. A suíte usa sessões de recepção distintas e requisições simultâneas.

## Evidências

- PostgreSQL 18.7 temporário em loopback. A etapa 04 aplicou uma migração sobre a etapa 03. A tentativa de reinstalação em outro banco do mesmo cluster encontrou a função de acesso essencial_api já criada pela migração 002. Um segundo cluster limpo aplicou quatro migrações e zero na repetição. Ambos foram encerrados e descartados.
- `npm test` passou em 5/5. O ajuste manteve oito reservas e a remarcação preservou os sete outros identificadores e intervalos. Uma única vencedora na última vaga e outra na disputa simultânea entre Pilates e fisioterapia. A perdedora recebeu conflito e alternativas. Conferidos sobreposição parcial, preparo, sala, equipamento, paciente, profissional, vínculo, habilitação, troca de paciente, fila, reposição, chegada, falta, cancelamento, preservação do passado e recusa de conclusão.
- `npm run typecheck`, `npm run lint`, `npm run build` e `node --check prototipo/app.js` passaram.
- Playwright com Chromium local em 390 × 850 com toque emulado e 1280 × 850 com teclado. Ativação com MFA, recurso, serviço, bloqueio, oito datas, correção de uma, confirmação, remarcação, confirmação de presença, saída e largura conferidos. Roteiro temporário descartado.

## Decisões e pendências

A semana começa na data escolhida. O fuso vem de CLINIC_TIMEZONE. O preparo ocupa o intervalo após a sessão. Cada serviço admite um conjunto opcional de equipamentos. A capacidade efetiva é a menor entre serviço, sala e equipamento. Fisioterapia e acupuntura têm uma vaga. Feriados cadastrados manualmente geram aviso. Para impedir reservas, cadastre um bloqueio. A fila é ordenada por entrada e a recepção confirma a vaga manualmente.

A série admite até 104 datas em até 366 dias. A remarcação de próximas inclui a selecionada e desloca as reservas futuras elegíveis pelo mesmo número de dias, com horário comum. As novas reservas exigem nova confirmação de presença. O CRM fornece os vínculos existentes. A inclusão de novos vínculos em pacientes já convertidos continua pendente de definição.

Validar calendário municipal, capacidade, regras de ausência e reposição, desempenho sob carga e aparelho físico com a clínica. Conclusão clínica reservada à etapa 05 e consumo de créditos à etapa 10. Ensaio local com dados sintéticos. Encerrada a etapa 04.
