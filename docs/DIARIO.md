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

# 29/12/2026 | Etapa 05 · Prontuário

Conferidos planejamento, índice, prompt 05, diário e dependências. Git em main com status e diff iniciais limpos. Os cinco testes anteriores passaram em PostgreSQL 18.7 descartável antes da alteração.

## Entrega

- `apps/api/migrations/005_prontuario.sql` cria fichas por versão, revisões, conclusões únicas por reserva e adendos. A tabela de conclusões identifica a ocorrência individual apta à futura avaliação de consumo.
- `apps/api/src/prontuario.ts`, `assinatura-teste.ts` e `acesso.ts` integram sete rotas POST em `/api/acesso/prontuario`, OpenAPI, autorização, auditoria e simulação explícita. `agenda.ts` exibe o estado realizada.
- `apps/web/src/Prontuario.tsx`, `main.tsx`, `Agenda.tsx` e `style.css` integram histórico, edição, revisão, adendo e cópia. `tests/prontuario.test.ts` cobre o aceite. `docs/PRONTUARIO.md` registra requisitos e lacunas.

## Reprodução

Em ambiente local fictício, execute `npm run migrate` e `npm run preparar`. Inicie `ESSENCIAL_ASSINATURA=simulacao npm run dev:api` e, em outro terminal, `npm run dev:web`. Use os passos das etapas 03 e 04 para vincular um profissional habilitado, reservar e registrar a chegada.

Entre como profissional e abra Prontuário. Liste pacientes vinculados, selecione a pessoa e registre o atendimento. Preencha os cinco campos, salve o rascunho, revise a versão salva e assine em simulação. Reabra o paciente, confira o original, acrescente adendo justificado e gere a cópia. Atualize a agenda para conferir a realização.

Em cluster de teste exclusivo na porta 55432 com essencial_test, rode `npm run migrate:test`, `npm run preparar:test` e `npm test`. A suíte cria dois profissionais com vínculos distintos e depois concede ao segundo vínculo adicional para testar o adendo.

## Evidências

- A migração 005 foi aplicada sobre a 004. A repetição da suíte atingiu o limite de login do banco de ensaio. Limpei os contadores desse banco e repeti a suíte. Resultado final 6/6.
- Edições e conclusões simultâneas tiveram uma resposta 200 e uma 409 por disputa. Uma linha em conclusões. Revisão anterior perdeu validade após nova edição. Verificados bloqueio sem simulação, recusa de cópia sem vínculo, troca de paciente, privacidade do rascunho, adendo sem duplicação, preservação do original, auditoria, no-store, recusa de UPDATE pelo banco e agenda sem conteúdo clínico.
- `npm run typecheck`, `npm run lint`, `npm run build`, `node --check prototipo/app.js` e `git diff --check` passaram.
- Playwright com Chromium local em 390 × 850 com toque emulado e 1280 × 850 com teclado. Sessões sintéticas injetadas e resposta de login simulada no navegador. API e banco reais de teste para o prontuário. Conferidos registro, revisão, conclusão, consulta, adendo, cópia, saída e largura. Banco encerrado e roteiro temporário descartado.

## Decisões e pendências

A chegada habilita a ficha. Plano e objetivos acompanham cada sessão. O autor da reserva conclui e o profissional vinculado à modalidade pode adicionar adendo. A cópia JSON em memória inclui somente registros concluídos autorizados. Validar essas escolhas, supervisão, identificação profissional, campos específicos, guarda, entrega ao titular e assinatura com a clínica e assessoria. Pendente aparelho físico. Uso real bloqueado. Encerrada a etapa 05.

# 29/12/2026 | Etapa 06 · Avaliações individuais

Conferidos planejamento, índice, regras comuns, diário, branch main e alterações locais da etapa 05. A suíte anterior passou em 6/6. A migração 006 foi aplicada sobre a 005 em PostgreSQL 18.7 descartável, essencial_test na porta 55432.

## Entrega

- `apps/api/migrations/006_avaliacoes.sql` cria o catálogo fictício, aplicações e leituras. A conta da API consulta instrumentos e acrescenta registros. Dificuldade v1 usa resposta direta, v2 usa média de duas respostas e Facilidade v1 inverte a direção. A aprovação vale exclusivamente para o ensaio.
- `apps/api/src/avaliacao.ts` e `acesso.ts` integram histórico, registro e adendo por POST em `/api/acesso/avaliacao/`, com OpenAPI, auditoria, autorização por ação e vínculo. A reserva com chegada determina paciente, modalidade e sessão. O profissional da reserva registra. Profissional vinculado pode corrigir com justificativa e revisão esperada.
- `apps/web/src/Avaliacoes.tsx`, `Prontuario.tsx`, `main.tsx` e `style.css` apresentam meta, reavaliação, gráfico, tabela, histórico de respostas e interpretação profissional.
- `tests/prontuario.test.ts` amplia o ensaio de integração da etapa 05.

## Reprodução

Em ambiente local fictício execute `npm run migrate`, `npm run preparar`, `npm run dev:api` e `npm run dev:web`. Com profissional habilitado e vinculado, registre a chegada em três sessões da mesma modalidade. Em Prontuário, liste pacientes vinculados, abra o paciente e escolha Avaliações da modalidade. Selecione Dificuldade v1 e mantenha objetivo e contexto iguais. Registre 7, 4 e 5 nas sessões em ordem cronológica. Confira a última linha e abra o registro para consultar ou acrescentar adendo.

Em banco descartável exclusivo execute `npm run migrate:test`, `npm run preparar:test` e `npm test`. O teste cria suas próprias sessões. Limpei os contadores de login do banco descartável antes da repetição final. Cluster encerrado.

## Resultados

- Suíte 6/6. A leitura 5 exibiu −2 desde o início e +1 desde a anterior. A resposta ausente entre 4 e 5 ficou sem medida. Zero válido, direção inversa, média 4,5, mudança de versão e contexto, meta e data conferidos. Fora da faixa, precisão inválida, expressão arbitrária e ausência obrigatória retornaram 400. Falta, troca de paciente, modalidade sem vínculo e recepção retornaram 403. Duplicidade e revisão obsoleta retornaram 409. O adendo preservou o original e a API recalculou as comparações. UPDATE recusado pelo banco.
- `npm run typecheck`, `npm run lint`, `npm run build`, `node --check prototipo/app.js` e `git diff --check` passaram.
- Playwright e Chromium em 390 × 850 com toque emulado e 1280 × 850 com teclado. Login simulado, sessão sintética, API e banco de teste. Conferidos cadastro de três medidas, tabela com 5, −2 e +1 e largura da página.

## Decisões e pendências

Cada versão, objetivo ou contexto diferente inicia série própria dentro da modalidade e do paciente. Objetivo e contexto usam texto exato após remoção de espaços externos. A ordem segue o início da sessão e a revisão mais recente vale para comparação. A ausência fica fora dos cálculos. A consulta das avaliações é separada da cópia de fichas concluídas.

Validar com a clínica protocolos, equivalência, licenças, aprovação técnica, critérios de interpretação, assinatura e inclusão na cópia ao titular. Pendentes avaliação regulatória, aparelho físico e leitor de tela. Uso real bloqueado. Encerrada a etapa 06.

# 29/12/2026 | Etapa 07 · Pilates

## Entrega

- Em `apps/api/src/agenda.ts` e `apps/web/src/Agenda.tsx`, a chamada reúne reservas por ocorrência, mostra professor, sala, equipamento, ocupação e vagas livres futuras. Cada reserva mantém seus comandos. A oferta à fila preenche o agendamento para prévia e confirmação manual. Uma ocorrência futura com fila continua ativa até a saída do último interessado ou a reserva.
- `apps/api/migrations/007_pilates.sql`, `apps/api/src/prontuario.ts` e `acesso.ts` acrescentam campos versionados e rotas POST em `/api/acesso/prontuario/pilates` e `/api/acesso/prontuario/sequencia`. A revisão e a assinatura simulada continuam vinculadas à versão da reserva. A cópia inclui os campos concluídos. A consulta de histórico inclui frequência e sequências privadas do profissional.
- `apps/web/src/Prontuario.tsx`, `main.tsx` e `style.css` apresentam a frequência separada das avaliações e permitem selecionar atividades, editar, salvar e revisar a ficha individual. `tests/agenda.test.ts` cobre o aceite e `tests/prontuario.test.ts` confere a cópia sem os dados auxiliares.

## Reprodução

Em PostgreSQL descartável exclusivo com essencial_test na porta 55432, execute `npm run migrate:test`, `npm run preparar:test` e `npm test`. O ensaio cria os dados fictícios, habilita a assinatura simulada no processo e desloca a primeira turma para o passado para registrar a falta.

Para conferir pela interface local fictícia, aplique `npm run migrate` e `npm run preparar` no ambiente local de ensaio. Inicie `npm run dev:api` com ESSENCIAL_ASSINATURA=simulacao e `npm run dev:web`. Na Agenda, configure sala, equipamento e serviço Pilates com três vagas. Com professor habilitado e quatro pacientes vinculados, reserve três séries no mesmo horário. Em Espera, inclua o quarto, cancele uma reserva e use Oferecer vaga. Confira a prévia e confirme. Após o início, marque uma falta e duas chegadas. No Prontuário do professor, abra cada paciente, prepare uma sequência, registre atendimento, selecione as atividades e complete os campos. Salve, revise e conclua cada versão. Use Repor sessão para escolher outra data e um serviço privado de capacidade um.

## Resultados

- PostgreSQL 18.7 temporário em loopback. Seis migrações iniciais e seis testes aprovados antes da alteração. Migração 007 aplicada uma vez e zero na repetição. Suíte final 6/6. Cluster encerrado.
- Três reservas em uma ocorrência, quarto interessado em espera, cancelamento, uma vaga liberada e preenchida, uma falta e duas conclusões com respostas e assinaturas distintas. Reservas futuras idênticas. Recepção e troca de paciente recusadas. Revisão incompleta e conclusão sem revisão recusadas. Reposição individual concluída com vínculo à falta.
- `npm run typecheck`, `npm run lint`, `npm run build`, `node --check prototipo/app.js` e `git diff --check` passaram.
- Chromium com Playwright em 390 × 850 com toque emulado e 1280 × 850 com teclado. Login simulado, API e banco de teste. Conferidos filtro de data, ocupação, frequência, criação e seleção de sequência, rascunho e revisão. Largura do documento igual à janela.

## Decisões e pendências

O serviço usa um conjunto de equipamentos com capacidade própria. O menor limite entre serviço, sala e conjunto determina a lotação. A fila é ordenada por entrada e a seleção é manual. A sequência pertence ao professor e substitui somente o texto de atividades. A ficha de Pilates exige todos os campos para revisão e data de próxima avaliação posterior à aula. A rota genérica anterior permanece disponível para compatibilidade e a interface usa a rota específica. A frequência conta conclusões, faltas e chegadas abertas no histórico completo de Pilates.

Validar com a clínica limites, política de fila, faltas, reposição, conteúdo da ficha e periodicidade. Pendentes aparelho físico, leitor de tela, assinatura válida e homologação clínica. Uso real bloqueado. Encerrada a etapa 07.

# 29/12/2026 | Etapa 08 · Acupuntura

Conferidos planejamento, índice, prompt 08, diário, branch main, status e diff. Preservadas as alterações locais das etapas anteriores. A dependência 06 passou na suíte inicial de seis testes.

## Entrega

- A agenda individual usa as regras existentes de sala, profissional habilitado, vínculo e capacidade um. O preparo ocupa o intervalo após a sessão. Agenda.tsx mostra o tempo de preparo no horário reservado.
- apps/api/migrations/008_acupuntura.sql acrescenta campos às fichas versionadas e identifica a coleta em avaliações. Os registros anteriores recebem momento não informado, em série própria.
- apps/api/src/acesso.ts, prontuario.ts e avaliacao.ts integram ao OpenAPI as rotas POST /api/acesso/prontuario/acupuntura e /api/acesso/avaliacao/coleta. A ficha usa a revisão, assinatura simulada, adendos e cópia existentes. A coleta usa os instrumentos fictícios da etapa 06 e preserva interpretações e revisões.
- apps/web/src/Prontuario.tsx, Avaliacoes.tsx e main.tsx integram a ficha, o momento da coleta e as comparações. A diferença na mesma reserva é depois menos antes. A evolução entre visitas usa o mesmo paciente, modalidade, instrumento e versão, objetivo, contexto e momento. A ausência fica nula e aparece como “Sem medida”. O acompanhamento textual independe de pontuação.
- tests/agenda.test.ts cobre o aceite e a privacidade.

## Reprodução

Em PostgreSQL descartável exclusivo com essencial_test na porta 55432, execute npm run migrate:test, npm run preparar:test e npm test. Para explorar a interface com dados fictícios, use o ambiente local de ensaio do README, npm run migrate, npm run preparar, ESSENCIAL_ASSINATURA=simulacao npm run dev:api e npm run dev:web em outro terminal.

Na Agenda, configure serviço de acupuntura de 40 minutos com 10 de preparo, uma vaga e sala. Com profissional habilitado e paciente vinculado, reserve duas visitas em datas distintas e registre as chegadas. No Prontuário, abra o paciente e registre o atendimento. Em Avaliações de acupuntura, selecione Dificuldade v1 e mantenha objetivo e contexto idênticos. Na primeira visita registre 7 antes e 4 depois. Na segunda registre 5 antes e deixe a coleta posterior ausente. Confira as duas seções e abra os registros para ler a interpretação. Salve e revise a ficha antes da conclusão simulada.

## Resultados

- PostgreSQL 18.7 temporário em loopback. Sete migrações iniciais, uma adicional e zero na repetição. Contadores de login reiniciados entre execuções no banco descartável. Cluster encerrado e descartado.
- npm test passou em 7/7. Primeira visita −3, segunda sem resultado posterior e sem diferença. Evolução antes a antes −2. Adendo preservou o 4 original e recalculou a diferença para −4 após correção para 3. Contexto distinto, zero válido, acompanhamento sem pontuação, troca de paciente, duplicidade e acesso indevido conferidos.
- Profissional sem habilitação recusado. Reserva às 14h45 conflitou com sala e profissional em preparo após sessão das 14h às 14h40. Prévia às 14h50 disponível.
- Observação privada ausente da agenda, auditoria e histórico de outro paciente. Perfil financeiro recusado no prontuário e nas avaliações. A verificação de permissão de cobrança retornou somente a autorização. A cobrança efetiva depende da etapa 10.
- npm run typecheck, npm run lint, npm run build, node --check prototipo/app.js e git diff --check passaram. Playwright com Chromium em 390 × 850 com toque emulado e 1280 × 850, login simulado, sessão sintética, API e banco de teste. Conferidos rascunho, revisão, coleta, comparação, ausência e largura.

## Validação pendente com Aline

Proposta para revisão de Aline Silveira. Confirmar se objetivo, relato antes da sessão, observações do profissional, técnica realizada, pontos ou regiões, duração, resposta após a sessão, intercorrências e retorno devem ser obrigatórios. Definir quando exigir materiais e lote e como registrar campos inaplicáveis. Até a decisão, a revisão exige ao menos um campo preenchido. Duração informada deve ser inteira positiva em minutos e lote exige material. A ficha aceita texto livre.

Pendentes aceite de Aline, validação dos instrumentos, assinatura válida, aparelho físico e conferência da cobrança quando disponível. Uso real bloqueado. Encerrada a etapa 08.

# 29/12/2026 | Etapa 09 · Fisioterapia

Conferidos planejamento, índice, prompt 09, diário, branch main, status e diff. Preservado o trabalho anterior. A dependência 06 passou na suíte inicial de sete testes.

## Entrega

- apps/api/migrations/009_fisioterapia.sql acrescenta o conteúdo da especialidade à versão da ficha. apps/api/src/acesso.ts publica POST /api/acesso/prontuario/fisioterapia no OpenAPI. prontuario.ts usa o vínculo, a habilitação, a reserva com chegada, o autor autenticado, a revisão, a assinatura simulada, os adendos e a cópia comuns.
- apps/api/src/fisioterapia.ts valida avaliação inicial, sessão, reavaliação e alta. A identificação do paciente vem do cadastro. A data local vem da reserva. Nome profissional e CREFITO são declarados na ficha. História, exame, exames complementares, diagnóstico e prognóstico são exigidos nas avaliações. Plano, conduta, evolução e intercorrências são exigidos em cada registro. Para justificar inaplicabilidade nos campos clínicos e intercorrências, usar “Não se aplica – motivo”.
- Cada ficha aponta para a última reserva assinada de Fisioterapia. A revisão e a conclusão conferem a sequência cronológica sob bloqueio transacional por paciente. A alta exige escolha explícita e justificativa. Após a alta, uma nova avaliação inicial abre outro episódio. O adendo permanece associado à reserva original.
- apps/web/src/Fisioterapia.tsx, Prontuario.tsx e style.css apresentam os episódios, as medidas por objetivo, as diferenças desde o início e desde a medida anterior e o histórico do plano. A comparação usa somente fichas assinadas do episódio. A revisão exige justificativa para mudar plano, valor-alvo ou prazo.
- Hipóteses de ensaio. De 1 a 12 objetivos definidos na avaliação inicial, com atividade, região, lado, unidade e linha de base fixos no episódio. A reavaliação exige medida de cada objetivo. Sessão e alta permitem ausência. A interface destaca igualdade com o alvo, sem interpretar direção clínica. A série funcional independe das escalas da etapa 06.

## Reprodução e resultados

No PostgreSQL descartável do README, executar npm run migrate:test, npm run preparar:test e npm test. Para a interface de ensaio local, executar npm run migrate, npm run preparar, ESSENCIAL_ASSINATURA=simulacao npm run dev:api e npm run dev:web em outro terminal. Usar somente dados fictícios.

Na Agenda, criar seis reservas individuais de Fisioterapia para o mesmo paciente vinculado e registrar chegadas. No Prontuário, abrir o paciente e registrar os atendimentos em ordem cronológica. Salvar, revisar e assinar em simulação cada ficha. Na inicial, criar dois objetivos de subir degraus, região joelho, lados direito e esquerdo, valores 2 e 4, meta 8 e prazo futuro. Reavaliar com 8 e 7, depois 8 e 5. Alterar o plano e justificar a piora à esquerda. Conferir a variação recente de 0 e −2. Registrar sessão com 8 e 8, conferir “Em tratamento”, selecionar Alta profissional na próxima reserva e justificar. Abrir nova avaliação inicial na sexta reserva. Expandir o episódio anterior e adicionar adendo à primeira ficha.

- PostgreSQL 18.7 temporário em loopback. Oito migrações iniciais, uma adicional e zero na repetição. Contadores de login reiniciados entre execuções. Cluster encerrado e descartado.
- npm test passou em 8/8. tests/agenda.test.ts verificou as séries, a ausência de transferência da medida de Pilates, a recusa de duplicidade, troca de paciente, acesso da recepção, versão anterior incorreta, justificativa ausente, alta sem decisão e continuação após alta. Conferidos autoria, assinatura original, adendo, cópia e privacidade.
- npm run typecheck, npm run lint, npm run build e git diff --check passaram. Chromium via Playwright em 390 × 850 com toque emulado e 1280 × 850, login simulado e API de teste. Conferidos episódios, histórico, comparação, rascunho e revisão sem transbordamento horizontal.

## Pendências

Validar com Aline os campos obrigatórios e inaplicáveis, a identificação completa do paciente, a conferência do CREFITO, os limites e a revisão de objetivos, a interpretação das medidas e a regra de ordem cronológica. Pendentes supervisão e assinaturas de estágio, assinatura válida, aparelho físico e homologação clínica. Uso real bloqueado. Encerrada a etapa 09.

# 29/12/2026 | Etapa 10 · Financeiro

Conferidos planejamento, índice, regras comuns, prompt 10, diário, branch main, status e diff. Preservadas as alterações anteriores. As dependências 07 a 09 passaram nos oito testes iniciais.

## Entrega

- apps/api/migrations/010_financeiro.sql cria contratos, títulos, movimentos separados de sessões e caixa, pedidos e revisões de estorno, conferências e registros de idempotência. A conta operacional tem leitura e inserção. A conclusão individual e a falta acionam o consumo por reserva. A fila de divergências deriva dos eventos ainda sem movimento e contém identificação administrativa, modalidade, data e motivo.
- apps/api/src/financeiro.ts e acesso.ts integram as rotas POST /api/acesso/financeiro ao OpenAPI, à sessão autenticada, à transação e à auditoria. A chave de repetição pertence ao autor e vincula os dados da operação. Bloqueios transacionais por paciente e conta protegem o saldo e o fechamento. A recepção consulta somente identificação, vigência, modalidade e saldo de sessões. Gestão consulta totais, conferências e estornos. Financeiro registra contratos, despesas, baixas e solicitações.
- apps/web/src/Financeiro.tsx, main.tsx e style.css apresentam as ações por perfil. Valores digitados em reais são enviados em centavos inteiros. A tela preserva o formulário em falhas recuperáveis e permite atualizar os saldos após o registro.
- tests/agenda.test.ts exercita o fluxo com reservas, faltas, fichas e conclusões reais da API em dados fictícios.

## Decisões de ensaio

A mensalidade cobre uma vigência informada, com renovação manual. O valor contratado é líquido do desconto autorizado. O primeiro vencimento define os seguintes com intervalos mensais. Centavos excedentes vão para as primeiras parcelas. Cada versão fixa a regra de falta. Cancelar não debita. A reposição de falta debitada aproveita o crédito original. A reposição de cancelamento ou falta sem débito usa crédito na conclusão. Quando há cobertura ambígua, vencida, insuficiente ou ausente, a administração confere o vínculo antes do débito. A ficha permanece disponível ao profissional.

O previsto soma títulos de entrada menos saída. O realizado soma movimentos líquidos. A conferência compara o acumulado da conta até a data informada, inclusive. Diferença exige justificativa. O fechamento bloqueia novos títulos por vencimento e movimentos por data até o corte. Estornos usam data aberta e preservam o original. O financeiro solicita com justificativa e a gestão aprova. Com uma única gestora ativa, a aprovação exige senha novamente e gera revisão posterior. Com mais de uma, o aprovador deve ser diferente do solicitante.

## Reprodução e resultados

No PostgreSQL descartável descrito no README, executar npm run migrate:test duas vezes, npm run preparar:test e npm test. Para o ensaio visual local com dados fictícios, executar npm run migrate, npm run preparar, ESSENCIAL_ASSINATURA=simulacao npm run dev:api e npm run dev:web em outro terminal.

No Financeiro, abrir uma conta e contratar oito créditos de Pilates por R$ 800 em duas parcelas. Informar vigência que inclua as reservas e a versão da política. Na Agenda, registrar três chegadas do mesmo paciente e concluir as três fichas individuais em simulação. Em Contas a receber e pagar, registrar R$ 400 na primeira parcela. Atualizar e conferir cinco sessões, R$ 400 a receber, R$ 800 previstos e R$ 400 realizados. Solicitar estorno com justificativa. Na Gestão, aprovar e registrar a revisão quando aplicável. Atualizar e conferir cinco sessões, R$ 800 a receber e realizado zero. Na Recepção, consultar Saldo de sessões.

- PostgreSQL 18.7 temporário em loopback. Uma migração sobre as nove anteriores, dez em instalação limpa e zero na repetição. Clusters encerrados e descartados. O ensaio isolado de agenda passou com uma gestora e a suíte completa com gestão independente.
- npm test passou em 8/8. Duas baixas simultâneas com a mesma chave devolveram o mesmo identificador. A reutilização com outro valor foi recusada. Conferidos os saldos antes e após o estorno, senha incorreta, revisão, baixas parciais, limite do título, divergência de caixa, fechamento por conta e correção em data aberta.
- Conferidas falta debitada, reposição sem segundo débito, cancelamento, modalidade incompatível, troca de paciente, resolução única e conclusão com saldo zerado. A fila administrativa omitiu o conteúdo clínico. A recepção recebeu somente saldo e dados de identificação da cobertura.
- npm run typecheck, npm run lint, npm run build e git diff --check passaram. Chromium via Playwright em 390 × 850 com toque emulado e 1280 × 850, com login simulado e API de teste. Criadas conta e contratação, conferido total em reais e ausência de transbordamento horizontal.

## Pendências

Validar com Aline política de falta, reposição, vigência, renovação, descontos, parcelamento e procedimento de revisão. Confirmar com a contabilidade as obrigações fiscais. Pendentes homologação da clínica, aparelho físico e autorização para uso real. Pagamentos são registros manuais de ensaio. Encerrada a etapa 10.

# 29/12/2026 | Etapa 11 · Hoje

Conferidos planejamento, índice, regras comuns, prompt 11, diário, branch main, status e diff. Preservado o trabalho anterior. A primeira execução da dependência 10 falhou na disputa por horário da Agenda. A repetição passou em 8/8. A disputa passou também na suíte final.

## Entrega

- apps/api/src/hoje.ts, acesso.ts e agenda.ts integram POST /api/acesso/hoje ao OpenAPI, à sessão, à auditoria por bloco e à validação de datas. Cada bloco autoriza antes da consulta. As respostas usam Cache-Control no-store. A recepção recebe agenda, vagas e retornos ativos do CRM. O profissional recebe agenda própria e ações para chegadas vinculadas e habilitadas. A gestão recebe indicadores agregados. O caixa exige leitura de cobranças, caixa e despesas. Administração técnica isolada não tem acesso.
- apps/web/src/Hoje.tsx, main.tsx e style.css apresentam filtros, estados vazios, carregamento, erro e nova tentativa por bloco. Com funções acumuladas, Rotina e Caixa usam consultas e períodos próprios. O caixa abrange a unidade. A troca de visão desmonta os resultados do painel. A saída e a expiração limpam a sessão e cancelam leituras pendentes.
- Agenda.tsx, Prontuario.tsx e Crm.tsx abrem a agenda filtrada, a ficha da reserva ou o cadastro do retorno. A confirmação de chegada usa a transição existente. A ficha recupera a última versão do próprio autor. A consulta de vagas considera horários futuros ativos, descontando reservas agendadas, confirmadas e chegadas. O filtro de retorno usa data do CRM e, quando selecionado, vínculo de profissional e modalidade.
- tests/agenda.test.ts acrescenta o ensaio sintético de Hoje.

## Critérios de ensaio

Datas inclusivas no fuso da clínica, até 366 dias. Para agenda e conversão vale o início da sessão. Os filtros de profissional e modalidade incidem sobre a ocorrência, exceto nos pacotes, que usam modalidade contratada e vínculo atual. Cancelamentos e remarcações saem das contagens. A nova reserva entra pela própria data. Uma reposição é outra reserva.

| Indicador | Numerador | Denominador | Datas e exceções |
| --- | --- | --- | --- |
| Ocupação | Reservas agendadas, confirmadas, chegadas e faltas | Capacidade somada uma vez por ocorrência ativa ou com falta | Início no período. Horário desativado só por cancelamento sai da oferta. A falta ocupou a vaga reservada. |
| Faltas | Reservas com falta | Faltas e chegadas, inclusive concluídas | Início no período. Agendamentos sem desfecho ficam fora. |
| Conversão | Grupos avaliados com ficha concluída e plano preenchido na primeira avaliação ou depois | Grupos de paciente, modalidade e profissional com avaliação registrada ou avaliação inicial de Fisioterapia concluída | Ambas as sessões no período. Conta uma vez por grupo. Rascunhos de plano ficam fora. |
| Pacotes próximos do fim | Pacotes com até dois créditos ou vencimento em até sete dias | Pacotes vigentes com saldo positivo | Fotografia no fim do período. Considera criação, vigência e movimentos até o corte. Cancelar não consome crédito. |
| Reavaliações pendentes | Últimos prazos que vencem no período | Últimos prazos preenchidos até o fim do período | Última leitura por paciente, profissional, modalidade, instrumento, objetivo e contexto ou última ficha concluída de Pilates por paciente e profissional. Uma leitura posterior substitui a anterior. Prazos de metas funcionais e texto livre de retorno ficam fora. |

Os três primeiros indicadores exibem percentual. Os dois últimos mostram contagens. A gestão recebe somente o estado restrito quando há menos de cinco pessoas distintas. Em faltas, conversão, pacotes e reavaliações, aplica-se também o limite a cada subgrupo não vazio. Sem denominador, a tela mostra Sem dados. O limite é uma hipótese local e não garante anonimização por comparação entre filtros.

O caixa soma entradas e despesas pagas pela data do movimento, com estornos negativos. Vencimentos somam o saldo atual em aberto dos títulos a receber com vencimento no período. O filtro financeiro usa somente datas.

## Reprodução e resultados

Em PostgreSQL descartável exclusivo do README, executar npm run migrate:test, npm run preparar:test e npm test. O cenário Hoje em tests/agenda.test.ts cria a turma de 20/03/2036. Para a interface local fictícia, executar npm run migrate, npm run preparar, ESSENCIAL_ASSINATURA=simulacao npm run dev:api e npm run dev:web em outro terminal. Entrar com uma conta de ensaio autorizada. Em Hoje, selecionar período, profissional e modalidade, aplicar filtros e conferir vagas e chegadas. Abrir a ficha com o profissional vinculado, salvar um rascunho e reaplicar os filtros. Com funções acumuladas, alternar Rotina e Caixa e sair.

- PostgreSQL 18.7 temporário em loopback. Dez migrações iniciais. Suíte final 9/9. Turma de 12 vagas com cinco chegadas, cinco faltas e um cancelamento. Ocupação 10/12, faltas 5/10, conversão 5/5, pacotes 5/10 e reavaliações 5/5. Conferidos período sem dados, grupo pequeno e cinco prazos adicionais da mesma pessoa protegidos.
- Em base limpa, entradas R$ 100,00, despesas R$ 30,00 e vencimentos R$ 7.900,00. Ensaios repetidos acumulavam títulos na unidade. O teste passou a medir a diferença em relação ao saldo inicial. Conferidos acessos negados, funções acumuladas, saída e recusa da sessão encerrada.
- Chromium com Playwright em 390 × 850 com toque emulado e 1280 × 850. Login simulado, sessões sintéticas, API e banco de teste. Conferidos os cinco atalhos, filtros, teclado, foco, largura, troca de perfil, limpeza do painel e armazenamento local e de sessão vazios. Falha HTTP 503 simulada em Faltas. A nova tentativa repetiu apenas essa consulta. A recepção pediu somente agenda, equipe e retornos. Financeiro isolado pediu apenas caixa.
- npm run typecheck, npm run lint, npm run build e git diff --check passaram. Servidores encerrados e banco descartado.

## Pendências

Validar com Aline critérios de conversão, prazos, limite de divulgação e regras de renovação. Pendentes aparelho físico, leitor de tela, avaliação de privacidade e homologação clínica. Uso real bloqueado. Encerrada a etapa 11.

# 29/12/2026 | Etapa 12 · Validação V1

Conferidos planejamento, prompts, diário, branch main, status, diff e dependências. Mantidas as alterações anteriores. A etapa acrescentou docs/VALIDACAO-V1.md e os roteiros de tests/v1. A aplicação permaneceu sem alterações funcionais.

## Reprodução e resultados

Seguir os comandos de VALIDACAO-V1.md na cópia limpa. PostgreSQL 18.7 descartável em loopback, credenciais independentes, dez migrações e zero na repetição. npm test passou em 9/9. Typecheck, lint, build, verificação sintática do protótipo e git diff --check passaram.

- ensaio.mjs percorreu o protótipo e a aplicação em Chromium 1280 × 850 e 390 × 850 com toque emulado. Uma Ana por execução, um homônimo, vaga única, falta, reposição, cinco fichas, medidas 7, 4 e 5, adendo, cópia e pedido de acesso. Perda da resposta da baixa e repetição com movimento único. Sete sessões e R$ 600 a receber. Conferidos foco, armazenamento, expiração e recuperação de Faltas.
- perfis.mjs conferiu 40 combinações e simulou desligamento, revogação e auditoria. indisponibilidade.mjs confirmou HTTP 200, 503 e 200 com parada e reinício do banco.
- recuperar.sh restaurou outra base no cluster temporário. Primeira leitura em 160 ms e comparação em 220 ms. Iguais 1.451 registros de 36 tabelas. Encerrados servidores e descartados cluster, cópia e dump.

## Pendências

Falharam a inclusão de outra modalidade no cadastro convertido e o fechamento pela tela. O ensaio acrescentou os vínculos no banco e corrigiu o campo de fechamento na requisição. As falhas, riscos, responsáveis propostos e verificações da seção 07 estão no relatório. Assinatura e identidade documental simuladas. Sem envio externo. Encerrada a etapa 12.
