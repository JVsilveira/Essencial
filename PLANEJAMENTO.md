# Essencial
## 01 · A rotina da clínica

**Plano inicial para Pilates, acupuntura e fisioterapia**  
Versão 0.2 · 28 de dezembro de 2026 · Proposta para validação

A recepção precisa saber quem vem hoje e onde há vagas. O profissional precisa consultar o plano de cada paciente e registrar o atendimento. A gestão precisa conferir o que foi recebido e o que falta cobrar. Cada pessoa verá apenas os dados necessários ao seu trabalho.

### Como uma paciente passa pelo sistema

1. **Primeiro contato.** Ana, paciente fictícia, pede horários de Pilates. A recepção registra nome, canal, preferência de horário e próxima ação. A origem pode ser Instagram, indicação ou outro canal. Evitar relato clínico nessa etapa.
2. **Avaliação.** Ao confirmar a primeira visita, a recepção aproveita o cadastro e verifica duplicidade. O profissional registra avaliação, objetivo individual, medida inicial e data de reavaliação.
3. **Agenda.** Ana reserva terças e quintas às 18h por quatro semanas. A recepção vê as oito datas e resolve conflitos antes de confirmar o pacote.
4. **Sessão.** A recepção confirma a presença. O profissional registra a evolução individual e conclui o atendimento. O sistema lança um único consumo no pacote conforme a política aprovada.
5. **Reavaliação.** O profissional compara a medida atual com a anterior e a inicial, registra sua interpretação e decide o próximo passo.
6. **Fechamento.** O financeiro confere parcelas e recebimentos. A recepção vê o saldo de sessões para combinar a renovação.

### Limites da primeira versão

Aplicação web interna e responsiva, inicialmente para uma unidade no Brasil. Inclui controle financeiro manual. Portal do paciente, integração com bancos, emissão fiscal automática, mensagens automáticas e importação de prontuários ficam para etapas próprias.

**Responsável pela clínica.** Aline Silveira é a proprietária e a profissional responsável pela Essencial. Ela usa seu perfil profissional no Instagram para divulgar os atendimentos da clínica. Esse perfil será a referência para a linguagem e a identidade visual do projeto.

---

## 02 · Cadastro, agenda e atendimento

### O que aparece em cada tela

| Tela | Ações principais |
| --- | --- |
| Hoje | Ver agenda, vagas, confirmações e tarefas do dia conforme o perfil. |
| Relacionamento | Acompanhar contato, avaliação marcada, início, pausa e retorno. Registrar responsável e próxima ação. |
| Pacientes | Pesquisar, cadastrar, registrar responsável legal quando necessário e consultar histórico autorizado. |
| Agenda | Alternar dia e semana, filtrar profissional, sala e modalidade, criar séries e encaixes. |
| Prontuário | Consultar plano, registrar sessão, aplicar escalas, comparar resultados e assinar. |
| Financeiro | Controlar pacotes, parcelas, recebimentos, despesas e fechamento. |
| Administração | Configurar serviços, recursos, usuários, permissões e auditoria. |

### Regras da agenda

- **Pilates em grupo.** Uma turma ocupa um horário com capacidade definida pelo profissional, sala e equipamentos disponíveis. Cada vaga tem presença, pacote e evolução próprios. A tela da turma não exibe detalhes clínicos.
- **Fisioterapia e acupuntura.** Começar com sessões individuais de duração configurável e intervalo para preparação. Permitir combinar modalidades no plano do paciente sem misturar os registros.
- **Recorrência.** Definir dias, horário, frequência, início e término. Mostrar feriados, bloqueios e conflitos. Alterar uma ocorrência ou as futuras, preservando as já atendidas.
- **Exceções.** Diferenciar agendamento, confirmação, chegada, realização, falta e cancelamento. Registrar motivo administrativo mínimo, reposição vinculada à sessão original e fila de espera. Cobrança de falta depende da política contratada.
- **Concorrência.** Se duas pessoas tentarem reservar a última vaga, apenas uma reserva deve ser confirmada. A outra recebe opções de horário.

### Indicadores da gestão

Ocupação por modalidade, faltas por período, avaliações convertidas em planos, pacotes próximos do fim e reavaliações pendentes. Cada indicador deve informar período e critério de contagem. Restringir relatórios que permitam identificar pacientes.

---

## 03 · Pontuação e evolução individual

**Decisão proposta.** Cada paciente terá uma linha do tempo por objetivo e instrumento. A pontuação pode subir ou descer. A interpretação depende do sentido da escala e da avaliação do profissional.

### Exemplo de leitura

Medida fictícia de dificuldade para realizar uma atividade, de 0 a 10, em que valores menores representam menor dificuldade. Exemplo de interface, sem validade clínica atribuída.

| Data | Resultado | Desde o início | Desde a última medida |
| --- | --- | --- | --- |
| 02/03 | 7 | Referência | Sem comparação |
| 16/03 | 4 | −3 pontos | −3 pontos |
| 30/03 | 5 | −2 pontos | +1 ponto |

Na última visita, Ana relatou mais dificuldade que na anterior e menos que no início. O gráfico mostra as duas comparações. Cabe ao profissional avaliar o significado dessa mudança e registrar o contexto.

### Como calcular e apresentar

1. O responsável técnico aprova o instrumento, licença, versão em português, público, unidade, faixa válida, fórmula, direção e regras para respostas ausentes.
2. O profissional define objetivo, lado ou região quando pertinente, medida inicial, meta e periodicidade. Pode acompanhar diferentes objetivos em paralelo.
3. A API valida as respostas, calcula o resultado conforme a versão aprovada e guarda respostas, resultado, versão, autor, data e vínculo com a sessão.
4. Para medidas comparáveis, calcular **atual menos anterior** e **atual menos inicial**. Apresentar valores originais, gráfico e tabela acessível. Se houver mudança incompatível de instrumento ou protocolo, iniciar nova série.
5. Mostrar “sem medida” quando faltar avaliação. Ausência não vale zero. Só usar rótulos de mudança clinicamente relevante com critério validado para aquele contexto e revisão profissional.

### Proteções

Sem ranking entre pacientes, perda automática de pontos por tempo, mistura de escalas incompatíveis ou influência de pagamentos e faltas. Frequência é um indicador separado. Correções preservam a versão anterior e registram a justificativa. Sem diagnóstico, prescrição ou alta automáticos. Avaliar o enquadramento regulatório pela finalidade do software antes do uso clínico, inclusive do cálculo proposto, conforme [orientações da Anvisa sobre software como dispositivo médico](https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/produtos-para-a-saude/manuais/software-como-dispositivo-medico-perguntas-e-respostas/%40%40download/file).

---

## 04 · Financeiro e permissões

### Um pacote tem dois saldos

Exemplo fictício de oito sessões por R$ 800, em duas parcelas iguais. Após três sessões realizadas e uma parcela paga, restam **cinco sessões e R$ 400 a receber**. Reagendar uma sessão futura não altera nenhum saldo. Um pagamento antecipado não registra presença.

- **Contratação.** Sessão avulsa, pacote ou mensalidade. Registrar valor acordado, vigência, créditos, parcelamento, desconto autorizado e política de cancelamento vigente na contratação.
- **Recebimentos.** Registrar vencimento, pagamento total ou parcial, data, conta, meio e referência. Distinguir a vencer, vencido, parcial, quitado e estornado. Conferir Pix, cartão e dinheiro manualmente.
- **Despesas e caixa.** Controlar fornecedores, categorias, contas a pagar e pagamentos. Mostrar entradas e saídas realizadas separadas da previsão. Conciliar por conta e registrar divergências.
- **Fechamento.** Bloquear edição direta após fechar o período. Corrigir por lançamentos vinculados, com justificativa, autoria e aprovação independente quando disponível. Se houver apenas uma gestora, exigir nova autenticação e revisão posterior.
- **Fiscal.** Validar com a contabilidade as obrigações de recibos, notas, prazos e retenção conforme município e atuação como pessoa física ou jurídica. Manter o processo fiscal vigente até validar a integração.

### Acesso inicial por função

| Função | Acesso permitido | Restrição padrão |
| --- | --- | --- |
| Recepção | Contatos, cadastro, agenda e saldo de sessões | Sem prontuário, caixa ou despesas |
| Profissional | Agenda própria e prontuários vinculados ao cuidado | Sem caixa ou prontuários alheios |
| Financeiro | Identificação mínima, cobranças e caixa | Sem avaliações e evolução |
| Gestão | Indicadores, aprovações e fechamento | Sem acesso clínico automático |
| Administração técnica | Contas, configuração e manutenção | Sem leitura rotineira de conteúdo clínico ou financeiro |

A mesma pessoa pode acumular funções mediante autorização registrada. Nenhum usuário aprova o próprio aumento de permissão. Revisar acessos periodicamente e revogar sessões no desligamento. Acesso excepcional exige motivo, duração limitada, alerta e revisão.

---

## 05 · Privacidade e prontuário

Base de trabalho para o Brasil. O responsável técnico, a assessoria jurídica e a contabilidade devem validar os pontos aplicáveis à operação antes do piloto com dados reais.

### Dados e direitos

- **Inventário.** Mapear finalidade, dados mínimos, base legal, responsáveis, destinatários, prazo de guarda e descarte por processo. Dados de saúde são sensíveis. Avaliar as hipóteses dos arts. 7º e 11 da [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm), incluindo tutela da saúde nos limites legais. Separar assistência, cobrança e divulgação. Evitar consentimento genérico.
- **Transparência.** Disponibilizar aviso de privacidade versionado e canal para acesso, cópia, correção e outros direitos. Verificar identidade e representação, acompanhar prazos e justificar retenção obrigatória. Para menores, observar o melhor interesse e validar a representação.
- **Governança.** Definir controlador, operadores e canal do encarregado conforme enquadramento. Revisar contratos, suboperadores, localização e transferências internacionais. Preparar relatório de impacto como medida preventiva. Proibir uso da base clínica para segmentar campanhas.

### Registro profissional

Seguir a [Resolução COFFITO 414/2012](https://www.coffito.gov.br/nsite/?p=1727) para fisioterapia. Mapear identificação obrigatória, história clínica, exame, exames complementares, diagnóstico e prognóstico fisioterapêuticos, plano, evolução, intercorrências e identificação profissional com data e CREFITO. Prever supervisão e assinaturas em estágios quando aplicável.

Separar rascunho e registro assinado. Preservar autoria e integridade, com adendos rastreáveis. Validar a modalidade de assinatura por documento conforme a [Lei 14.063/2020](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14063.htm). Conferir habilitação para cada modalidade, inclusive a [Lei 15.345/2026 sobre acupuntura](https://planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15345.htm) e normas do conselho aplicável.

### Guarda e descarte

Adotar pelo menos **20 anos desde o último registro** antes de considerar eliminação do prontuário. Verificar impedimentos, prazos superiores e requisitos de digitalização e descarte da [Lei 13.787/2018](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm). Sem exclusão automática ou destruição de originais por simples upload. Definir prazos próprios para contatos, registros financeiros e cópias de segurança.

---

## 06 · Arquitetura e segurança

**React com TypeScript e Vite** no navegador, **Node.js com TypeScript e NestJS** na API e **PostgreSQL** como banco relacional. Começar com uma aplicação modular, uma API REST documentada em OpenAPI e implantação simples. Separar identidade, cadastro, agenda, prontuário, avaliações, financeiro e auditoria.

### Caminho dos dados

O navegador pede uma visão específica. A API identifica o usuário, valida função, vínculo com o paciente e campos permitidos. O banco executa a operação em transação. A API registra a ação e devolve apenas os campos necessários. Anexos permanecem privados, com validação de tipo, tamanho, verificação de conteúdo e acesso temporário autorizado.

**Entidades centrais.** Paciente e responsável, profissional e habilitação, série e ocorrência, turma e reserva, atendimento e evolução, instrumento e aplicação, contrato e movimentação de créditos, parcela e pagamento, despesa e evento de auditoria. Identificadores únicos evitam consumo ou baixa em duplicidade. Usar centavos inteiros para dinheiro.

### Controles mínimos e evidências

| Risco | Controle e prova antes do piloto |
| --- | --- |
| Conta comprometida | Contas pessoais, MFA obrigatório, preferência por passkeys, recuperação verificada, limites de tentativas e revogação. Testar perda do dispositivo. |
| Acesso indevido | Negar por padrão na API. Testar cada perfil, troca de identificador, anexos e exportações. |
| Vazamento | TLS, banco privado, criptografia de discos, anexos e backups, chaves separadas e rotacionáveis. Sem dados clínicos em logs, analytics, URLs ou armazenamento persistente do navegador. |
| Sessão ou entrada insegura | Cookies Secure, HttpOnly e SameSite, expiração por inatividade, proteção CSRF, CSP, validação de entrada e consultas parametrizadas. |
| Fraude ou erro | Auditar leituras, alterações, exportações, permissões e estornos com autor, horário, referência e resultado. Proteger trilha contra alteração e alertar sobre acessos em massa. |
| Falha de infraestrutura | Backup isolado e imutável, recuperação pontual e teste de restauração. Metas propostas de perda máxima de 15 minutos e retorno em 4 horas, sujeitas a ensaio e orçamento. |

Separar desenvolvimento, testes e produção. Usar dados sintéticos e segredos gerenciados. Não armazenar números completos de cartão, códigos de segurança ou credenciais bancárias. Para pagamentos futuros, usar provedor especializado e conciliar eventos autenticados.

---

## 07 · Entrega e critérios de aceite

Estimativa preliminar para uma pessoa desenvolvedora em tempo integral, com retornos semanais da clínica e revisões especializadas disponíveis. Reestimar após a descoberta. Não inclui prazos externos de contratação, licenciamento ou regularização.

| Etapa | Prazo | Evidência para avançar |
| --- | --- | --- |
| 0. Descoberta | 1 semana | Clínica aprova fluxos, protótipo, papéis, instrumentos e política de pacotes. |
| 1. Fundação | 2 semanas | Login com MFA, matriz de acesso, auditoria, ambientes separados e primeiro teste de recuperação. |
| 2. Cadastro e agenda | 2–3 semanas | Contato convertido sem duplicação, série editável e última vaga protegida em teste simultâneo. |
| 3. Prontuário e escalas | 3–4 semanas | Profissional valida cálculos, dados ausentes, regressão, assinatura, adendo e cópia do prontuário. |
| 4. Financeiro | 2–3 semanas | Conferir pagamento parcial, falta, reposição, estorno e fechamento. Repetir requisição sem duplicar lançamentos. |
| 5. Homologação | 2 semanas | Executar rotina completa com dados fictícios, revisar segurança, restaurar backup e treinar a equipe. |

**Total estimado de 12 a 15 semanas até a homologação interna.** A liberação de dados reais exige decisão registrada da clínica após todas as verificações abaixo.

### Antes de usar dados reais

- Validar fluxos em celular e computador, navegação por teclado, contraste, estados de erro e continuidade durante indisponibilidade. Simular dois atendentes e pacientes homônimos.
- Revisar requisitos do [OWASP ASVS](https://asvs.owasp.org/), dependências e segredos. Fazer avaliação independente de segurança, corrigir e retestar falhas críticas e altas antes do piloto.
- Simular incidente. Conter, preservar evidências e avaliar risco ou dano relevante. Quando exigível, o controlador comunica ANPD e titulares em regra em três dias úteis desde o conhecimento de que dados pessoais foram afetados. Validar exceções e prazos específicos. Manter registro inclusive dos incidentes não comunicados por pelo menos cinco anos conforme a [Resolução ANPD 15/2024](https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html).
- Registrar pareceres aplicáveis, responsáveis, plano de contingência e critérios de interrupção do piloto. Começar com equipe restrita e conferir agenda, prontuários e caixa diariamente.

### Primeira reunião com Aline Silveira

Confirmar município, composição da equipe e habilitações, capacidade das turmas, regras de faltas e reposição, instrumentos usados hoje, documentos fiscais e existência de dados legados. Levar formulários em branco e simular o percurso de Ana antes de aprovar as telas.
