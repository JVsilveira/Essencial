# Prontuário · Etapa 05

Mapa da seção 05 do planejamento. Ensaio local com pacientes fictícios. O responsável técnico e a assessoria jurídica precisam aprovar o fluxo antes do uso real.

## Inventário e direitos

| Processo | Finalidade e dados | Acesso e guarda |
| --- | --- | --- |
| Identificação | Nome, identificador e final do telefone para distinguir pacientes. Vínculo, habilitação e reserva delimitam o cuidado. | Profissional vinculado. Definir prazos próprios de cadastro e agenda. |
| Assistência | Plano, objetivos, atendimento, evolução, intercorrências, versões, revisão, autoria, data, conclusão e adendos. | Rascunho privado do autor. Histórico concluído por vínculo e modalidade. Guarda clínica abaixo. |
| Cópia | JSON em memória com identificação, modalidades autorizadas, sessões concluídas e adendos. | Profissional com permissão de exportação e vínculo. A API audita geração e recusa. |
| Auditoria | Autor, ação, referência, horário, resultado e detalhe operacional. | Administração técnica. Definir prazo e revisão de acessos. Conteúdo clínico fora da trilha. |
| Agenda | Reserva, presença e realização. | Recepção recebe dados administrativos. A conclusão identifica a reserva apta à futura avaliação de consumo. |

A API exige sessão ativa e envia `Cache-Control: no-store`. A interface mantém a ficha em memória e desmonta o prontuário na saída. A cópia fica disponível para seleção manual. Definir proteção das cópias transferidas.

Antes do piloto, identificar controlador, operadores, encarregado, destinatários e bases legais por finalidade, inclusive tutela da saúde quando aplicável. Separar assistência, cobrança e divulgação. Proibir segmentação de campanhas pela base clínica. Rever contratos, suboperadores, localização, transferências e relatório de impacto. [LGPD, arts. 7º e 11](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)

Validar aviso versionado, canal e prazos para acesso, cópia, correção e demais direitos. Conferir identidade e representação, inclusive de menores, e documentar o melhor interesse e retenções obrigatórias. O CRM registra pedidos. A entrega ao titular depende de procedimento aprovado.

## Registro profissional e supervisão

O profissional da reserva registra a ficha após a chegada. Cada gravação cria uma versão. O servidor exige a versão corrente e registra a revisão antes da conclusão. A conclusão referencia uma única versão revisada por reserva. O papel operacional pode consultar e inserir nesses registros. Um profissional vinculado à mesma modalidade pode acrescentar adendo com justificativa, complemento, autoria e data. O original permanece disponível.

Plano e objetivos acompanham cada sessão. A interface sugere os da última sessão anterior concluída na mesma modalidade. A clínica precisa confirmar essa regra e a autorização de adendos por outro profissional.

| Requisito de fisioterapia | Cobertura e pendência |
| --- | --- |
| Identificação do paciente | Referência ao cadastro. Confirmar e completar campos obrigatórios. |
| História clínica, exame e exames complementares | Definir campos específicos e critérios de preenchimento. |
| Diagnóstico e prognóstico fisioterapêuticos | Definir registros próprios e validação profissional. |
| Plano, evolução e intercorrências | Campos textuais obrigatórios para revisão. Registrar explicitamente a ausência de intercorrências. |
| Profissional, data e CREFITO | Identificador da conta, habilitação por modalidade e datas do servidor. Conferir identidade profissional, conselho, número e situação cadastral. |
| Estágio | Fluxo pendente. Exigir identificação do estagiário, supervisor habilitado, revisão e assinaturas aplicáveis antes de permitir esse uso. |

Validar as exigências de cada modalidade com o conselho aplicável. [COFFITO 414/2012](https://www.coffito.gov.br/nsite/?p=1727) · [Lei 15.345/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15345.htm)

## Assinatura e guarda

O módulo de teste exige `ESSENCIAL_ASSINATURA=simulacao` no servidor e ação explícita para concluir ou adicionar adendo. Sem essa configuração, a API recusa ambas as ações. O marcador **Simulação sem validade jurídica** acompanha o resumo SHA-256 do registro. Login e MFA identificam a sessão. O resumo serve para ensaio e carece de prova de identidade e validade jurídica.

Antes do uso real, validar o método por documento, identificação do signatário, integridade, verificação posterior, revogação e guarda das evidências. Implementar e homologar o método aprovado. [Lei 14.063/2020](https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2020/lei/l14063.htm)

Adotar pelo menos 20 anos desde o último registro, incluindo adendos, antes de avaliar descarte. Verificar impedimentos, prazos superiores, digitalização e autorização de descarte. Sem exclusão automática ou destruição de originais por upload. Definir prazos para rascunhos, contatos, registros financeiros e backups, além de restauração e proteção das cópias. [Lei 13.787/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13787.htm)
