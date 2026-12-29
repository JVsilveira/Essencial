# Segurança da etapa 02

O ensaio usa apenas identidades sintéticas em loopback. As responsabilidades e os limites abaixo são propostas a validar com a clínica.

## Ameaças e responsáveis

- A clínica confirma a identidade, aprova cada função, revisa acessos mensalmente e comunica desligamentos imediatamente. O operador local entrega convites privados e registra a autorização de provisionamento fora da aplicação. A administração técnica executa alterações de funções de outras pessoas e consulta a trilha. A função técnica é exclusiva e só pode ser criada no terminal.
- Contra roubo de credenciais, a API usa scrypt com salt individual, TOTP com otplib 13.6.0 e rejeição de reutilização do intervalo. Convites, sessões e códigos de recuperação são aleatórios e armazenados por hash. A recuperação exige senha e código de uso único, revoga sessões e exige novo TOTP. Perda do dispositivo exige ação imediata do titular.
- Cinco tentativas por login em dez minutos, com limite adicional de 60 por ambiente. O limite global pode bloquear usuários legítimos. A sessão expira após 15 minutos sem solicitação autorizada de sessão ou oito horas desde a criação. A API usa cookie __Host-essencial com Secure, HttpOnly, SameSite Strict e caminho raiz. Exige origem exata do Vite, JSON e cabeçalho X-Essencial. O navegador mantém os dados em memória.
- A API registra autor, horário, ação, referência opaca, resultado e alterações de funções na transação. Recusas de operações conhecidas são registradas. A conta operacional pode consultar e inserir eventos e o banco bloqueia alteração, exclusão e truncamento. O proprietário do banco conserva poderes administrativos. A clínica deve revisar recusas e acessos em massa. Alerta automático e cópia imutável externa estão pendentes.
- A equipe de infraestrutura deve separar a senha de administração, a credencial operacional, a chave AES-256-GCM do MFA, as chaves de anexos e a chave de backup. A preparação local gera valores independentes, com credencial operacional e chave MFA no mesmo arquivo privado por ambiente. Antes do piloto, usar cofre com controles independentes, rotação e recuperação testadas, TLS e armazenamento cifrado. A perda da chave MFA exige novo cadastro dos fatores.

## Acesso clínico

A matriz em politica.ts nega ações desconhecidas. Gestão pode consultar indicadores e aprovar ou fechar períodos. O profissional precisa de função explícita, habilitação por modalidade e vínculo com o paciente naquela modalidade. O responsável técnico confere credenciais e documenta o início e o fim do cuidado. A remoção da habilitação elimina os vínculos correspondentes. A agenda própria exige identidade coincidente. A etapa usa identificadores sintéticos e registros de teste inseridos pelo proprietário do banco. A futura tabela de pacientes deverá referenciar esses identificadores.

Acesso excepcional permanece bloqueado. Proposta para avaliação da clínica em urgência assistencial. Exigir profissional habilitado, nova autenticação, motivo codificado, paciente e modalidade únicos, leitura por até 30 minutos, alerta imediato ao responsável técnico e revisão independente em 24 horas. Registrar concessão, uso, expiração e revisão. Proibir exportação e renovação automática.

A rota POST /api/acesso/verificar testa decisões da matriz e devolve apenas permissão. Cada módulo futuro deverá obter autor da sessão, derivar contexto dos registros persistidos, verificar ação e campos na mesma transação, auditar a operação efetiva e repetir testes de acesso direto, troca de paciente, exportação e recusa. A verificação isolada jamais substitui esse controle.

## Ensaio de restauração

Use dois clusters descartáveis independentes em loopback. A origem é essencial_test na porta 55432. O destino vazio é essencial_restore na porta 55433. Configure credenciais por arquivo privado do PostgreSQL, sem senha na linha de comando. Use diretório privado temporário e chave de ensaio independente. O exemplo usa Bash.

```sh
set -euo pipefail
umask 077
export PGHOST=127.0.0.1 PGUSER=essencial
pasta=$(mktemp -d)
openssl rand -hex 32 > "$pasta/chave"
pg_dump -p 55432 -Fc essencial_test | openssl enc -aes-256-cbc -pbkdf2 -salt -pass file:"$pasta/chave" -out "$pasta/backup.enc"
psql -p 55433 -d essencial_restore -c 'CREATE ROLE essencial_api NOLOGIN'
openssl enc -d -aes-256-cbc -pbkdf2 -pass file:"$pasta/chave" -in "$pasta/backup.enc" | pg_restore -p 55433 --single-transaction -d essencial_restore
```

Compare contagens de contas, auditoria, vínculos e migrações. Confira privilégios da trilha com has_table_privilege. Remova sessões no destino isolado antes de qualquer uso. Descarte a cópia e a chave de ensaio. A cópia local usa CBC sem autenticação, com chave temporária na mesma pasta. Para operação, exigir integridade autenticada, custódia separada, cópia imutável, recuperação pontual e ensaio das metas de 15 minutos de perda e quatro horas de retorno.
