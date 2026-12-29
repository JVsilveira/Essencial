# Essencial · Fundação local

Use Node.js 26.15.1, npm 12.2.3 e Docker Compose v2 ou superior. As versões completas estão em `package-lock.json`. Execute na raiz, com dados sintéticos.

## Instalação

```sh
npm ci
```

Na primeira execução, gere duas senhas independentes. O comando preserva arquivos existentes.

```sh
node - <<'JS'
const fs = require('node:fs')
const { randomBytes } = require('node:crypto')
for (const file of ['.env', '.env.test']) {
  if (fs.existsSync(file)) continue
  const template = fs.readFileSync(file + '.example', 'utf8')
  const content = template.replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'))
  fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 })
}
JS
```

Use um fuso IANA em `CLINIC_TIMEZONE`. Execute em um terminal sem variáveis de configuração herdadas. Preserve a senha local enquanto existir o volume.

## Inicialização

```sh
docker compose up -d --wait db
npm run migrate
npm run migrate
npm run preparar
```

Em banco vazio, espere duas migrações aplicadas e depois zero. O PostgreSQL 18.7 local usa `essencial_local` em 127.0.0.1:55431 com volume persistente.

Execute `npm run dev:api` e `npm run dev:web` em terminais separados.

- [Acesso individual](http://127.0.0.1:5173/)
- [Disponibilidade da API e do banco](http://127.0.0.1:3000/api/health)
- [Contrato OpenAPI](http://127.0.0.1:3000/api/openapi.json)

O Vite encaminha `/api` à API. Para ensaiar a falha, execute `docker compose stop db` e clique em **Verificar conexão**. Espere HTTP 503. Execute `docker compose up -d --wait db` e repita a consulta. Espere HTTP 200.

## Verificação

```sh
npm run typecheck
npm run lint
npm run build
docker compose up -d --wait test
npm run migrate:test
npm run migrate:test
npm run preparar:test
npm test
docker compose stop test
```

O banco `essencial_test` usa 127.0.0.1:55432 e armazenamento temporário em memória. Parar o serviço descarta seus dados. Os scripts aceitam somente migrações de avanço. Para encerrar o ambiente local, use Ctrl+C nos dois terminais e `docker compose stop db`.

O build gera `apps/api/dist` e `apps/web/dist`.

## Contas individuais

A preparação cria o arquivo privado de acesso operacional e configura o papel do PostgreSQL. Repita após alteração de fuso ou recriação do banco. Preserve a chave do MFA enquanto existirem contas. Consulte [segurança](docs/SEGURANCA.md).

Em um terminal local, crie convites em uma pasta privada fora do projeto.

```sh
pasta=$(mktemp -d)
npm run provisionar -- tecnica.demo "$pasta/tecnica.json" tecnica
npm run provisionar -- pessoa.demo "$pasta/pessoa.json"
```

Cada arquivo é exclusivo e contém identificador, convite e segredo TOTP. Entregue em mãos ao titular, que deve cadastrar o segredo em um autenticador por tempo (seis dígitos, 30 segundos). Em **Ativar conta**, informe identificador, convite, senha pessoal e código atual. Guarde o código de recuperação separadamente e descarte o arquivo de convite. O convite expira em uma hora.

Entre com a conta técnica, abra **Contas** e atribua funções à segunda conta. Salvar funções encerra as sessões do destinatário. Aguarde o próximo código do autenticador para entrar novamente. **Auditoria** mostra os últimos 50 eventos. **Desligar** revoga as sessões e bloqueia o acesso.

Em **Recuperar acesso**, informe identificador, senha e código de recuperação. Cadastre o novo segredo e conclua a ativação com nova senha e código TOTP em até 15 minutos. Perda da senha, do código ou da janela de ativação exige verificação presencial, desligamento e novo provisionamento individual.
