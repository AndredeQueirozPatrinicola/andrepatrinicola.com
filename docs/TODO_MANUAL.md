# TODO do André — evolução do portfólio

## 1. Preparar acesso e configuração da AWS

- [x] Recuperar o `infra/terraform.tfvars` a partir da configuração do state de produção.
- [x] Configurar o perfil `personal` e verificar a conta.

Os comandos desta página usam **PowerShell 7** na raiz da API. Em 4 de
dezembro de 2026, a autenticação foi verificada e o arquivo local de
variáveis foi recuperado do state remoto. Os comandos abaixo servem para
validar o acesso ou preparar outro ambiente.

```powershell
Set-Location C:\dev\andrepatrinicola-api
aws configure list-profiles
aws sts get-caller-identity --profile personal --query Account --output text --no-cli-pager
```

A conta esperada pelo Terraform é **736102549394**, na região **us-east-1**.
Se você usa o login do console para obter credenciais temporárias, faça o
login em um perfil de origem separado e use `credential_process` para que o
Terraform leia a sessão pela AWS CLI. Se você já tem um perfil `personal`
funcional no seu outro ambiente, use a configuração existente.
[Login pela AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html) ·
[Suporte a login por SDK](https://docs.aws.amazon.com/sdkref/latest/guide/feature-login-credentials.html) ·
[Exportação no formato de credential process](https://docs.aws.amazon.com/cli/latest/reference/configure/export-credentials.html).

```powershell
aws login --profile portfolio-console --region us-east-1
aws configure set credential_process 'aws configure export-credentials --profile portfolio-console --format process' --profile personal
aws configure set region us-east-1 --profile personal
aws sts get-caller-identity --profile personal --query Account --output text --no-cli-pager
```

Traga o arquivo de variáveis do ambiente que mantém a produção. Os campos
`contact_sender_email` e `contact_recipient_email` são obrigatórios. Preserve
os valores atuais de GitHub App, ID do repositório do site e opções de
LinkedIn, assistente, Queue Lab e orçamento quando configurados. Sem o
arquivo original, reconcilie os valores com o ambiente antes do primeiro
apply. O arquivo fica ignorado pelo Git.

## 2. Revisar o código e provisionar com as rotas fechadas

- [x] Revisar o diff da API e confirmar que o primeiro plano contém somente as mudanças da integração.
- [x] Autorizar o deploy e aplicar o primeiro plano antes de fazer merge em `main`.

```powershell
git status --short --branch
git diff --check
npm ci
npm run typecheck
npm run integrations:openapi -- --check
npm test

terraform -chdir=infra init
terraform -chdir=infra plan -input=false '-var=studio_integrations_enabled=false' '-out=studio-prepare.tfplan'
terraform -chdir=infra show -no-color studio-prepare.tfplan
```

O plano deve incluir a nova Lambda de autorização, suas permissões e logs,
o authorizer, a ampliação da role de deploy e os acessos de auditoria e
idempotência no Studio. Pare para revisar se aparecer substituição de
recursos existentes, remoção de dados ou alterações em funcionalidades
alheias à integração. Depois de revisar o plano salvo:

```powershell
terraform -chdir=infra apply studio-prepare.tfplan
```

Use a configuração S3 já versionada de `infra/`. O bootstrap do bucket de
state pertence à instalação original. Os planos salvos são locais e podem
conter valores sensíveis. [Referência de planos do Terraform](https://developer.hashicorp.com/terraform/cli/commands/plan).

## 3. Publicar o código da API

- [x] Subir uma branch para revisão e aguardar os checks do PR. [PR da API](https://github.com/AndredeQueirozPatrinicola/andrepatrinicola-api/pull/2).
- [x] Fazer o merge só depois do apply anterior e acompanhar o deploy do commit. [Deploy concluído](https://github.com/AndredeQueirozPatrinicola/andrepatrinicola-api/actions/runs/47403335277).

As mudanças da API já têm um commit local na branch
`codex/studio-integration-drafts`. Em um checkout com mudanças ainda sem
commit, use a primeira parte dos comandos. Para a branch já preparada,
retome em `git push` após o primeiro apply.

```powershell
git switch -c codex/studio-integration-drafts
git add -- .github/workflows README.md dev docs infra package.json scripts src tests tsconfig.json
git diff --cached --stat
git diff --cached --check
git commit -m "Add scoped Studio draft integration API"
git push -u origin HEAD
$portfolioPr = gh pr create --base main --fill
gh pr checks $portfolioPr --watch
```

Faça o merge no GitHub depois da revisão. O workflow `Deploy` é disparado
pelo merge na API. As variáveis `AWS_DEPLOY_ROLE_ARN` e `CONTACT_API_URL` já
existem no repositório. Acompanhe o run de `main` correspondente ao merge:

```powershell
$portfolioMerge = gh pr view $portfolioPr --json mergeCommit --jq '.mergeCommit.oid'
gh run list --workflow deploy.yml --branch main --commit $portfolioMerge --limit 3
$portfolioRun = Read-Host 'ID do run de deploy'
gh run watch $portfolioRun --exit-status
```

Use o ID mostrado pelo comando anterior. Siga para a ativação depois do
status `success`. O site já tem o Studio que lê esses rascunhos e essa
entrega pode ser publicada pelo repositório da API. [Acompanhar runs com GitHub CLI](https://cli.github.com/manual/gh_run_watch).

## 4. Habilitar as quatro rotas

- [x] Revisar e aplicar o plano de ativação após o sucesso do deploy.

```powershell
git switch main
git pull --ff-only
terraform -chdir=infra plan -input=false '-var=studio_integrations_enabled=true' '-out=studio-enable.tfplan'
terraform -chdir=infra show -no-color studio-enable.tfplan
terraform -chdir=infra apply studio-enable.tfplan
```

Revise a adição das quatro rotas com authorizer customizado e dos limites
por rota no stage. Depois do smoke test, mantenha
`studio_integrations_enabled = true` no arquivo de variáveis de produção
para que o próximo plano regular preserve a ativação.

## 5. Emitir credencial temporária e validar no Studio

- [x] Criar um rascunho, repetir a submissão e verificar leitura, validação, edição e conflito de versão pela API.
- [x] Revogar a credencial de teste e confirmar que recebeu `403`.
- [ ] Opcionalmente, abrir e arquivar no Studio o rascunho interno `Teste de integração da API`.

```powershell
$env:AWS_PROFILE = 'personal'
$env:AWS_REGION = 'us-east-1'
$env:TABLE_NAME = terraform -chdir=infra output -raw studio_table_name
$portfolioApi = terraform -chdir=infra output -raw studio_api_url
$portfolioPosts = "$portfolioApi/integrations/v1/posts"
$portfolioCred = npm run --silent integrations:credential -- issue --scopes 'posts:read,posts:write' --hours 1 | ConvertFrom-Json -ErrorAction Stop
if ($LASTEXITCODE -ne 0 -or -not $portfolioCred.token) { throw 'Falha ao emitir a credencial de teste.' }
$portfolioHeaders = @{
  Authorization = "Bearer $($portfolioCred.token)"
  'Idempotency-Key' = [guid]::NewGuid().ToString()
}
$portfolioTitle = "Smoke test API Studio $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
$portfolioBody = @{ title = $portfolioTitle; locale = 'pt' } | ConvertTo-Json -Compress
$portfolioDraft = Invoke-RestMethod -Method Post -Uri $portfolioPosts -Headers $portfolioHeaders -ContentType 'application/json' -Body $portfolioBody
$portfolioReplay = Invoke-RestMethod -Method Post -Uri $portfolioPosts -Headers $portfolioHeaders -ContentType 'application/json' -Body $portfolioBody
if ($portfolioDraft.id -ne $portfolioReplay.id) { throw 'A criação não foi idempotente.' }
$portfolioDraftUrl = "$portfolioPosts/$($portfolioDraft.id)"
$portfolioRead = Invoke-RestMethod -Uri $portfolioDraftUrl -Headers $portfolioHeaders
if ($portfolioRead.id -ne $portfolioDraft.id) { throw 'A leitura devolveu outro rascunho.' }
"https://andrepatrinicola.com.br/admin/articles/$($portfolioDraft.id)/edit"
```

Abra o endereço impresso e confira o título. O artigo de teste fica em
rascunho e pode ser arquivado pelo Studio. A credencial em memória deve ser
revogada após o teste:

```powershell
npm run --silent integrations:credential -- revoke --credential $portfolioCred.credentialId
if ($LASTEXITCODE -ne 0) { throw 'Falha ao revogar a credencial de teste.' }
$portfolioDenied = Invoke-WebRequest -Uri $portfolioDraftUrl -Headers $portfolioHeaders -SkipHttpErrorCheck
if ($portfolioDenied.StatusCode -ne 403) { throw "Esperava 403 após revogação, recebi $($portfolioDenied.StatusCode)." }
Remove-Variable portfolioCred,portfolioHeaders
```

Emita uma nova credencial quando for configurar um cliente real e guarde-a
diretamente no gerenciador de segredos. O smoke test valida a API REST.

## Reverter a ativação

Caso precise fechar as rotas, aplique um plano com a flag em `false` e
persista esse valor na configuração de produção. O plano retira as rotas,
preservando o Studio, a tabela e os rascunhos.

```powershell
terraform -chdir=infra plan -input=false '-var=studio_integrations_enabled=false' '-out=studio-disable.tfplan'
terraform -chdir=infra show -no-color studio-disable.tfplan
terraform -chdir=infra apply studio-disable.tfplan
```

## Antes de publicar o perfil atualizado

- [ ] Confirmar cargo atual, data de início, empregador e como descrever a relação com clientes, quando houver. Confirmar a data de saída da experiência anterior e a situação da formação.
- [ ] Validar quais dados de AQP Software, Agent Workspace e demais produtos podem aparecer no site. Incluir os links e descrições públicas que devem ser usados.
- [ ] Aprovar as conquistas, métricas e menções a clientes que podem entrar no currículo e em artigos. Confirmar a política do telefone nas versões PDF.

## Ativação do MCP editorial

- [x] Publicar a API, habilitar `studio_editorial_mcp_enabled=true` em produção
  e publicar o Studio com o botão de aprovação de revisão.
- [x] Enviar a capa, validar o SEO de PT, EN e ES e solicitar revisão via MCP.
- [x] Abrir o [artigo sobre MCP no Studio](https://andrepatrinicola.com.br/admin/articles/312b0c92-13cf-4d0c-8db6-42c932cc3c27/edit)
  e clicar em **Aprovar esta versão para publicação via MCP** no painel
  **Publicação**. A aprovação corresponde à versão exibida.
- [x] Publicar as três versões do artigo e preparar a divulgação em português via MCP.
- [ ] Abrir o [rascunho de divulgação no Studio](https://andrepatrinicola.com.br/admin/publications/76867113-a7c5-8ad5-abda-6852e7bdf324)
  e clicar em **Aprovar texto**. O MCP usa a API oficial do LinkedIn para o envio.
