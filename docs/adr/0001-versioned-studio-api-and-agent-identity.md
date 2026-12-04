# ADR 0001 — API versionada e identidade dos agentes

**Status** · Proposta da Fase 0, com validação técnica na Fase 1.

## Contexto

O Studio já tem serviços de conteúdo e rotas humanas protegidas por Cognito.
O deploy tem uma identidade própria via GitHub OIDC. Um agente precisa de
permissões menores, revogação individual e autoria própria. Os contratos são
consumidos por dois repositórios com builds independentes.

## Decisão

- Adotar `/integrations/v1` no HTTP API existente. As rotas do Studio que
  atendem agentes chamam os mesmos serviços TypeScript de `/admin`. Os dois
  adaptadores passam uma identidade tipada aos serviços e usam a mesma
  validação de domínio. As rotas humanas mantêm a autenticação Cognito. As
  rotas de CI mantêm o authorizer GitHub OIDC.
- Manter OpenAPI 3.1 na API, com os schemas Zod reaproveitados sempre que a
  exportação expressar corretamente o contrato HTTP. Tratar refinamentos e
  transformações com testes de paridade. O site/MCP consome tipos gerados e
  versionados no checkout do site, sem dependência de um checkout vizinho no
  build. Migrar os DTOs do admin conforme os contratos estabilizarem.
- Usar um Lambda authorizer dedicado às rotas de integração, com cache de
  autorização desativado no MVP. Cada instalação recebe um bearer opaco,
  aleatório, com identificador público, escopos explícitos e validade. O
  authorizer consulta o registro com leitura consistente, compara o hash em
  tempo constante e transmite apenas a identidade e os escopos verificados.
  O handler aplica também o acesso ao recurso. Guardar apenas o digest do
  segredo e os metadados na tabela atual, com privilégio de leitura restrito
  aos registros de credenciais para o authorizer. Expiração é verificada na
  requisição. TTL serve apenas para limpeza. Provisionar, rotacionar e revogar
  por CLI administrativa local com IAM próprio e trilha de auditoria.
- Hospedar o adaptador MCP TypeScript no workspace do site (`packages/portfolio-mcp`).
  O processo local usa stdio e chama a API por HTTPS. Recebe a credencial do
  ambiente do processo ou de um gerenciador local de segredos. O cliente MCP,
  o contrato HTTP e o transporte ficam desacoplados.

## Alternativas e consequências

Cognito client credentials é uma alternativa para consumidores futuros que
precisem de OAuth. Há cobrança própria por M2M e a revogação imediata de um
token já emitido exige um controle adicional. Bearers opacos dão revogação na
próxima autorização e acrescentam uma chamada ao authorizer e uma leitura por
requisição autenticada. O deploy da Fase 1 precisa testar a política de IAM,
limites por rota e a correspondência entre authorizer, handler e OpenAPI.
Reaproveitar um token humano daria ao agente o privilégio do Studio inteiro.
[Authorizers do HTTP API](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-lambda-authorizer.html) ·
[Cognito M2M](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-define-resource-servers.html) ·
[Preços do Cognito](https://aws.amazon.com/cognito/pricing/).
