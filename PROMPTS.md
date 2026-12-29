# Essencial · Desenvolvimento da primeira versão

A primeira versão deve permitir que Aline Silveira acompanhe a mesma pessoa em três modalidades, organize a agenda e confira o caixa. O primeiro ensaio será local, com pacientes fictícios. O [planejamento 0.2](PLANEJAMENTO.md) contém as regras e as referências de privacidade, prontuário e segurança.

## Como começar

Cole o comando abaixo em uma conversa de desenvolvimento. Nas próximas, substitua 00 pelo número desejado. Cada arquivo também pode ser copiado diretamente.

```text
Em /mnt/hd/Projetos/Essencial, leia PROMPTS.md e PLANEJAMENTO.md. Execute somente o prompt 00 indicado no índice, incluindo as regras comuns, os testes e o registro da entrega.
```

## Ordem de execução

| Prompt | Entrega verificável | Depende de |
| --- | --- | --- |
| [00 · Produto e UX](prompts/00-produto.md) | Protótipo navegável da rotina de Aline | Planejamento |
| [01 · Engenharia](prompts/01-fundacao.md) | React, API e PostgreSQL funcionando localmente | 00 |
| [02 · Identidade e segurança](prompts/02-acesso.md) | Login, permissões e auditoria | 01 |
| [03 · CRM](prompts/03-pacientes.md) | Primeiro contato convertido em paciente | 02 |
| [04 · Agenda](prompts/04-agenda.md) | Reservas individuais e recorrentes | 03 |
| [05 · Prontuário](prompts/05-prontuario.md) | Plano, atendimento e histórico protegido | 04 |
| [06 · Avaliações](prompts/06-evolucao.md) | Pontuação individual e gráfico comparativo | 05 |
| [07 · Pilates](prompts/07-pilates.md) | Turmas, presença e evolução por participante | 06 |
| [08 · Acupuntura](prompts/08-acupuntura.md) | Sessão individual e acompanhamento | 06 |
| [09 · Fisioterapia](prompts/09-fisioterapia.md) | Avaliação, metas funcionais e reavaliação | 06 |
| [10 · Financeiro](prompts/10-financeiro.md) | Pacotes, pagamentos e fechamento | 07 a 09 |
| [11 · Painel](prompts/11-painel.md) | Rotina do dia e indicadores por perfil | 10 |
| [12 · Qualidade](prompts/12-validacao.md) | Ensaio completo e relatório de prontidão | 11 |

As etapas 07, 08 e 09 podem mudar de ordem. Cada uma acrescenta sua ficha aos mesmos serviços de pacientes, agenda, prontuário e avaliações. Nenhuma cria um cadastro paralelo.

## Regras comuns a todos os prompts

1. Trabalhe em /mnt/hd/Projetos/Essencial. Leia o planejamento, este guia e o diário existente. Confira arquivos, instruções locais e, se houver Git, branch, status e diff. Preserve o trabalho existente. Verifique as dependências pelo código e pelos testes. Se faltar uma entrega indispensável, identifique a lacuna sem marcar a etapa como pronta.
2. Execute só a etapa solicitada. A partir de 01 use React, TypeScript, Vite, Node.js, NestJS, PostgreSQL e REST com OpenAPI. Mantenha módulos na mesma aplicação. Nas etapas funcionais, entregue fluxo utilizável de ponta a ponta, com persistência, validação no servidor, interface, migrações locais quando necessárias e testes.
3. Use português brasileiro, datas locais, moeda em reais e fuso configurável. Faça telas responsivas, com teclado, foco visível, mensagens de erro, carregamento, estado vazio e prevenção de duplo envio. Preserve o formulário em memória durante falhas recuperáveis e limpe dados sensíveis ao encerrar a sessão.
4. Trabalhe com dados sintéticos e banco local descartável identificado para testes. Não use dados reais, credenciais compartilhadas, serviços externos de atendimento, publicação ou migração operacional. Preserve o escopo da seção 01 do planejamento. Registre hipóteses reversíveis e mantenha decisões clínicas, fiscais ou jurídicas pendentes fora de uso real.
5. Aplique as seções 04 a 06 do planejamento. Autorize na API por função, vínculo e ação. Teste acesso permitido e negado, inclusive por troca de paciente. Minimize respostas. Não grave conteúdo clínico em logs, URLs, telemetria ou armazenamento persistente do navegador. Audite acessos e alterações sem copiar o conteúdo.
6. Rode as verificações pertinentes, inclusive integração com PostgreSQL para regras transacionais e navegador em celular e desktop para telas. Confira regressões do fluxo anterior. Crie ou atualize docs/DIARIO.md com etapa, arquivos, comandos, resultados, decisões e pendências. Informe o caminho para reproduzir e pare ao concluir a etapa.

## Depois da primeira versão

Para cada melhoria, use o [prompt de evolução incremental](prompts/melhoria.md). Priorize pelo uso observado com Aline. Portal do paciente, integrações de mensagens, bancos, emissão fiscal e importação de históricos exigem avaliação própria. A aprovação técnica local não libera o sistema para dados reais.
