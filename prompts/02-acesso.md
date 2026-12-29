# 02 · Identidade, privacidade e auditoria

```text
Trabalhe em /mnt/hd/Projetos/Essencial. Leia PLANEJAMENTO.md, PROMPTS.md e docs/DIARIO.md se já existir. Siga as regras comuns e as dependências do índice. Execute apenas a etapa 02.

Implemente contas individuais, MFA obrigatório com biblioteca mantida, recuperação verificada, limitação de tentativas, expiração por inatividade e revogação. Use sessões em cookies protegidos e defesa CSRF. Inclua provisionamento local seguro sem senha fixa. Aplique a matriz da seção 04, negando acesso por padrão. Preveja acúmulo explícito de funções, sem autoelevação ou acesso clínico automático pela gestão.

Centralize a auditoria de leitura, edição, exportação, alteração de permissões e recusas. Restrinja a consulta e impeça a alteração da trilha pela conta operacional. Defina vínculo profissional-paciente, habilitação por modalidade e política de acesso excepcional. Documente ameaças, responsáveis e separação de chaves. Faça um primeiro ensaio local de backup e restauração isolada.

Aceite após testar MFA inválido, recuperação, sessão revogada, desligamento, tentativa de autoelevação, acesso direto sem permissão e ausência de dados sensíveis nos registros. Nos módulos futuros, repita os testes nas rotas efetivas.

Rode os testes aplicáveis, atualize docs/DIARIO.md e informe o que mudou, como verificar, resultados e pendências. Pare nesta etapa.
```
