# Essencial

Aplicação web para a rotina de uma clínica de Pilates, Acupuntura e Fisioterapia. A recepção acompanha o primeiro contato e a agenda, o profissional registra o atendimento e a gestão confere a ocupação e o caixa.

**Estado do projeto** · Versão em validação local, destinada a ensaios com dados fictícios. A assinatura de prontuário é simulada. Há duas limitações conhecidas no fluxo de cadastro e fechamento, descritas [abaixo](#limitações-conhecidas).

## Como funciona

- **Relacionamento e pacientes** — registra contatos, próximas ações, possíveis duplicidades e pedidos de privacidade. A conversão aproveita o cadastro do contato.
- **Agenda** — organiza turmas de Pilates e sessões individuais, com reservas recorrentes, capacidade, bloqueios, fila de espera, faltas e reposições.
- **Prontuário e evolução** — mantém fichas por modalidade, avaliações, metas, histórico de medidas, revisão, adendos e cópia dos registros concluídos. O acesso depende da função e do vínculo com o paciente.
- **Financeiro** — controla contratos, parcelas, pagamentos parciais, despesas, estornos e conferências. O saldo de sessões é independente do valor a receber.
- **Hoje** — reúne atendimentos, vagas, retornos, indicadores e caixa conforme o perfil da pessoa autenticada.

## Estrutura

| Diretório | Conteúdo |
| --- | --- |
| [apps/web](apps/web) | Interface responsiva em React, TypeScript e Vite |
| [apps/api](apps/api) | API REST em NestJS, autorização, auditoria e regras de negócio |
| [apps/api/migrations](apps/api/migrations) | Esquema e migrações do PostgreSQL |
| [tests](tests) | Testes de integração e roteiros adicionais de validação local |

O Vite encaminha as requisições de `/api` ao NestJS. A API usa uma conta PostgreSQL com permissões próprias. Os ambientes local e de teste têm bancos e credenciais separados.

## Executar localmente

Use Node.js **26.15.1**, npm **12.2.3** e Docker com Compose v2. Os comandos abaixo partem da raiz do repositório, em um terminal compatível com Bash.

### 1. Instalar e configurar

```bash
npm ci
node - <<'JS'
const fs = require('node:fs')
const { randomBytes } = require('node:crypto')

for (const file of ['.env', '.env.test']) {
  if (fs.existsSync(file)) continue
  const template = fs.readFileSync(file + '.example', 'utf8')
  const password = randomBytes(24).toString('hex')
  const content = template.replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + password)
  fs.writeFileSync(file, content, { flag: 'wx', mode: 0o600 })
}
JS
```

O script gera senhas independentes e preserva arquivos existentes. O fuso inicial é `America/Sao_Paulo`. Para mudar o fuso, use um identificador IANA em `CLINIC_TIMEZONE` e repita a preparação do ambiente correspondente.

### 2. Preparar o banco

```bash
docker compose up -d --wait db
npm run migrate
npm run preparar
```

Em uma instalação vazia, são aplicadas dez migrações. A próxima execução de `npm run migrate` deve aplicar zero. A preparação cria `.env.acesso` com a credencial operacional e a chave usada pelo MFA. Preserve os arquivos de ambiente enquanto o banco existir. Mantenha senhas, chaves e convites fora do Git.

### 3. Iniciar a API e a interface

Em um terminal, inicie a API com assinatura simulada para ensaiar a conclusão de fichas.

```bash
ESSENCIAL_ASSINATURA=simulacao npm run dev:api
```

Em outro terminal, inicie a interface.

```bash
npm run dev:web
```

- [Interface local](http://127.0.0.1:5173/)
- [Disponibilidade da API e do banco](http://127.0.0.1:3000/api/health)
- [Contrato OpenAPI em JSON](http://127.0.0.1:3000/api/openapi.json)

Use o endereço `127.0.0.1` da interface para manter a origem esperada pela API. Para encerrar, pressione Ctrl+C nos dois terminais e execute `docker compose stop db`. O volume local mantém os dados.

## Primeiro acesso

Crie uma conta técnica e uma conta de demonstração. Cada convite é individual, expira em uma hora e contém o segredo do autenticador. Use uma pasta privada fora do projeto.

```bash
pasta=$(mktemp -d)
npm run provisionar -- tecnica.demo "$pasta/tecnica.json" tecnica
npm run provisionar -- pessoa.demo "$pasta/pessoa.json"
```

1. Cadastre o segredo de cada convite em um autenticador TOTP de seis dígitos, com intervalo de 30 segundos.
2. Em **Ativar conta**, informe o identificador, o convite, uma senha individual de pelo menos 12 caracteres e o código atual do autenticador. Guarde o código de recuperação separadamente e descarte o arquivo do convite após a ativação.
3. Com a conta técnica, abra **Contas**, atribua funções à segunda conta e clique em **Salvar funções**. Para atendimento clínico, selecione a modalidade e use **Habilitar modalidade**.
4. Entre novamente com a conta de demonstração usando um novo código TOTP. A alteração de funções encerra as sessões da conta afetada.

| Perfil | Acesso principal |
| --- | --- |
| Recepção | Contatos, pacientes, agenda e saldo de sessões |
| Profissional | Agenda própria, avaliações e prontuários vinculados |
| Financeiro | Contratos, cobranças, despesas e caixa |
| Gestão | Indicadores, aprovações e fechamento |
| Administração técnica | Contas, permissões, habilitações e auditoria |

Em **Recuperar acesso**, use o identificador, a senha e o código de recuperação. Configure o novo segredo no autenticador e conclua a ativação em até 15 minutos. A opção **Desligar** na conta técnica bloqueia o acesso e revoga sessões.

## Testes e build

```bash
npm run typecheck
npm run lint
npm run build
docker compose up -d --wait test
npm run migrate:test
npm run preparar:test
npm test
docker compose stop test
```

O serviço `test` usa PostgreSQL em memória na porta **55432**. A parada descarta os dados de teste. O banco local usa a porta **55431**. A suíte cobre autenticação, permissões, cadastro, concorrência na agenda, prontuário, avaliações, modalidades, financeiro e indicadores.

Os [roteiros da V1](tests/v1) são executados separadamente. O ensaio de navegador requer Playwright e Chromium, portas locais livres e uma base de teste descartável. Os roteiros de indisponibilidade e restauração exigem ferramentas PostgreSQL locais. A restauração usa uma segunda base no mesmo cluster de teste.

## Limitações conhecidas

- **Vínculos por modalidade** — após converter um contato, a interface não permite acrescentar outra modalidade ao mesmo paciente. O ensaio das três modalidades precisou de vínculos preparados na base de teste.
- **Fechamento de caixa** — a tela envia `valor` e a API espera `informado`. O envio pela interface retorna HTTP 403. A conferência foi validada pela API com o campo correto.

A validação clínica, a avaliação independente de segurança e os testes em aparelhos físicos seguem pendentes. Use apenas dados fictícios.
