# Evolução do portfólio — diagnóstico e plano

**Fase 0 · 3 de dezembro de 2026.** Base de análise: site `e11608d` e API `9c48ffc` em checkouts irmãos. O diagnóstico descreve os contratos, o código e a infraestrutura versionados, com uma checagem de leitura das páginas públicas. A configuração efetiva da conta AWS, as credenciais e o faturamento ficaram fora da validação. [Repositório da API](https://github.com/AndredeQueirozPatrinicola/andrepatrinicola-api).

As ações que dependem do proprietário estão no [TODO manual](TODO_MANUAL.md).

## Current State

| Área | Como funciona hoje | Evidência |
| --- | --- | --- |
| Site | React Router em modo framework com `ssr: false`, React, TypeScript, Vite e npm workspaces. HTML e arquivos `.data` são pré-renderizados para S3 privado e CloudFront. O admin é um shell de SPA dentro do mesmo app. A Home, os jogos e os labs têm fluxos próprios. | [Arquitetura](ARCHITECTURE.md), [rotas](../apps/site/src/routes.ts), [CloudFront](../infra/README.md) |
| Identidade | O admin usa Cognito managed login com PKCE e MFA TOTP, access token do cliente web e escopo administrativo. A Lambda valida tipo de token, cliente e grupo `admin`. O workflow tem JWT GitHub OIDC separado e a API dispara o workflow com GitHub App. | Site `apps/site/src/auth/`. API `infra/auth.tf`, `src/shared/auth.ts` |
| Conteúdo | `/admin/articles` lista por tipo e status, com cursor. O Studio usa Tiptap JSON, schemas Zod estritos, autosave com `version`, recuperação local em caso de erro, preview com o renderizador público, checkpoints e restauração. PT, EN e ES são variantes do mesmo ID, cada uma com slug, SEO e prontidão próprios. | [Admin](../apps/site/src/features/admin), [renderizador](../apps/site/src/features/blog/ArticleContent.tsx). API `src/content/`, `src/studio/handler.ts` |
| Persistência e mídia | DynamoDB sob demanda com GSI, TTL e PITR guarda metadados, variantes, uso de mídia, deploys e registros sociais. O bucket privado versionado guarda originais, revisões e snapshots. A mídia usa POST pré-assinado, confirmação por bytes, formato/tamanho/dimensões e reprocessamento público em WebP e JPEG social no build. | API `infra/studio.tf`, `src/content/store.ts`, `src/media/service.ts`. [Pipeline de mídia](../scripts/studio/process-media.mjs) |
| Publicação e cache | O workflow serializa os deploys e congela um snapshot vinculado ao run. O build inclui as variantes selecionadas, sincroniza S3, invalida CloudFront e reporta o resultado. O CMS confirma `live` no reporte de sucesso. Assets com hash têm cache imutável, enquanto HTML, dados, PDFs e mídia pedem revalidação. | [Deploy](../.github/workflows/deploy.yml), [cache](../infra/README.md#caching). API `src/publishing/service.ts` |
| SEO e idiomas | PT/EN/ES têm URLs e dicionários próprios. Canonical, hreflang, Open Graph, Twitter Card, JSON-LD, sitemap, RSS por idioma e redirecionamentos de slug saem do build. O blog anuncia somente os idiomas que existem. Admin fora do sitemap, com `noindex`. | [Metadados](../apps/site/src/seo/meta.ts), [artigo](../apps/site/src/routes/blog-post.tsx), [sitemap](../apps/site/src/routes/sitemap.ts), [RSS](../apps/site/src/routes/blog-rss.ts) |
| Perfil e projetos | Dados TypeScript localizados já alimentam Sobre, Currículo, Labs e os documentos do assistente. O currículo tem timeline, competências ligadas a experiências e projetos, formação, idiomas e downloads. O catálogo dos Labs e a seleção de projetos do currículo são mantidos em módulos distintos. Os PDFs PT e EN são arquivos versionados, editados fora do modelo web. | [Dados](../apps/site/src/content), [repositórios](../apps/site/src/data/repositories.ts), [currículo web](../apps/site/src/features/resume/ResumeView.tsx), [documentos do assistente](../apps/site/src/features/assistant/knowledge.ts) |
| Distribuição | `/admin/publications` já tem rascunho editável, aprovação, cópia e registro manual, além da integração oficial e agendamento opcionais. Atualmente exige uma variante no ar. O texto inicial combina título, resumo, URL e hashtags. | [Publicação social no Studio](../apps/site/src/routes/admin/publication.tsx). API `src/social/service.ts`, `src/social/linkedin.ts` |
| Operação | A API usa Lambda e API Gateway HTTP API em `us-east-1`, com Terraform para configuração e GitHub Actions para empacotamento e deploy. Studio, LinkedIn, contato SES, assistente público Bedrock e lab SQS têm funções e fronteiras próprias. A distribuição CloudFront do site é configurada fora do Terraform deste checkout. | [Infra do site](../infra/README.md). API `infra/`, `.github/workflows/`, `dev/`, `docs/` |

As instruções e os fluxos de desenvolvimento estão nos READMEs, nos guias de arquitetura e no CI. Os dois checkouts e seus diretórios ascendentes não continham `AGENTS.md` ou `CLAUDE.md` aplicáveis. O bundle versionado no site é um backup Git, fora do workspace npm e do pipeline de publicação.

## Target State

```mermaid
flowchart LR
    Owner[Proprietário] --> Admin[Portfolio Studio]
    Agent[Agente local] -->|stdio| MCP[Portfolio MCP]
    MCP -->|HTTPS /integrations/v1| API[API Studio]
    Admin -->|HTTPS /admin| API
    API --> CMS[Serviços de conteúdo]
    CMS --> Store[(DynamoDB e S3)]
    CMS -->|Publicação aprovada| Deploy[GitHub Actions]
    Deploy --> Site[Site estático]
    Deploy --> Contexto[Projeção pública de contexto]
    Contexto --> API
    Owner -->|Divulgação manual| LinkedIn
```

- **Agentic CMS.** A API autentica cada instalação, aplica escopo e acesso ao recurso e registra alterações. O agente consulta conteúdo e prepara uma versão para o proprietário revisar no Studio. O pacote MCP usa somente os contratos HTTP. Claude Code, Codex e Agent Workspace podem consumir o mesmo contrato quando houver teste com o cliente correspondente.
- **Professional Profile.** Evoluir os modelos versionados existentes, com IDs estáveis, campos públicos explícitos e vínculos a projetos. A mesma fonte gera web, JSON e contexto para agentes, com Markdown exportável quando houver uso. Distinguir emprego, cliente autorizado para menção e iniciativa independente. Propostas ficam privadas e somente entram na fonte após revisão humana. A experiência web mantém as três rotas atuais e evolui com timeline legível, competências por domínio, hierarquia editorial e downloads PT/EN. As referências visuais orientam cronologia, autoria e densidade. [Brittany Chiang](https://brittanychiang.com/) · [Lee Robinson](https://leerob.com/) · [Linear](https://linear.app/).
- **Content Distribution.** Preparar texto adaptado para LinkedIn, resumo técnico, chamada curta, sugestões de imagem e metadados sociais em PT/EN. Registrar a revisão de origem e o link para a variante no site. O proprietário revisa, exporta e publica. O fluxo social manual existente oferece a interface inicial.
- **Editorial Engine.** Versionar diretrizes de voz autoral, estrutura e títulos, diagramas e imagens com alt/licença, citações primárias, revisão técnica, confidencialidade, localização de PT/EN e SEO. Exemplos devem partir de trabalho publicável e incluir decisões e trade-offs. Dados de clientes, código e detalhes internos exigem autorização antes de entrarem em qualquer rascunho. Um workflow MCP orienta a revisão. As regras obrigatórias de autorização e transição ficam no servidor.

## Gap Analysis

| Já disponível | Lacuna verificada e impacto | Prioridade |
| --- | --- | --- |
| Admin humano autenticado, serviços de domínio reutilizáveis | A API existente exige identidade humana de admin. Não há contrato OpenAPI, credencial de instalação, escopos granulares ou rota de integração. `dev/server.ts` simula usuário humano para qualquer bearer, então a futura validação de agente precisa passar por um caminho real separado no dev server. | Fase 1 |
| Lock otimista no update e condições em publicação | Criar artigo gera um novo ID por chamada. Retry depois de uma resposta perdida pode duplicar rascunhos. Os metadados de autoria atuais e os eventos de deploy não formam trilha por operação e cliente. | Fase 1 |
| Lista, detalhes, validação dentro de atualização e publicação | Lista por status/tipo sem busca temática. Ainda não há validação sem escrita pela API. O conteúdo de uma variante enviada no PATCH é uma substituição completa, por isso um agente precisa partir da versão carregada e preencher os campos exigidos. | Fase 1, busca limitada no MVP |
| Perfil e projetos estruturados em TypeScript, RAG público separado | Faltam projeção pública estável, modelo explícito de iniciativas independentes, certificações e propostas de alteração. A fase profissional descrita no briefing diverge da experiência ainda marcada como atual no site e nos PDFs. Cargo, datas, vínculo, formação, resultados divulgáveis e informações da AQP Software e do Agent Workspace devem ser confirmados. | Projeção nas Fases 1–2, evolução na Fase 4 |
| Conteúdo, revisão, preview e deploy já ligados ao Studio | `ready` indica completude por idioma. A publicação atual não exige aprovação humana registrada para uma versão. O estado `publishing` já é operacional, e um rascunho pode coexistir com uma revisão no ar. | Fase 3 |
| Upload validado e publicação social já disponíveis para humanos | Expor mídia a agentes requer dono, limites e escopo do upload até a associação. O fluxo social grava `article.live.revision`, mas preenche título, resumo e imagem a partir de campos editáveis. Assim uma alteração ainda em rascunho pode aparecer na divulgação. A URL social também pode divergir do canonical configurado no artigo. | Mídia na Fase 3 e distribuição na Fase 5 |

Os dois PDFs têm uma página, texto extraível e hierarquia legível na renderização. A coluna de datas e a ordem de leitura precisam de teste antes de afirmar compatibilidade com ATS. O telefone presente nos arquivos fica fora da projeção programática. O repositório já segue esse precedente nos documentos do assistente público.

## Architectural Decisions

1. **Versionar a interface para integrações e manter uma única implementação das regras de negócio.** O contrato OpenAPI e as validações moram no backend. Os consumidores usam tipos gerados com uma checagem de divergência em CI. A fronteira fica no HTTP API já adotado, com rotas e identidade de integração próprias. [ADR 0001](adr/0001-versioned-studio-api-and-agent-identity.md) · [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.1.html).
2. **Dar permissões de leitura e rascunho a cada instalação por concessão explícita.** `portfolio:read` cobre contexto, projetos, marca e diretrizes. `posts:read` cobre conteúdo publicado e rascunhos da própria instalação. `posts:write` cria, valida e edita seus rascunhos, com validação por versão e proibição de alterar identidade, aprovação e estado de publicação pelo payload. O escopo de mídia `media:write` fica restrito a imagens próprias. `profile:read` lê a projeção pública de perfil e currículo. `profile:propose` registra uma proposta privada. `posts:publish` fica fora do MCP inicial. Eventual concessão exige aprovação humana prévia da versão e dos idiomas, além do escopo.
3. **Definir replay e auditoria antes de conceder escrita.** Criar rascunho com `Idempotency-Key`, chave vinculada a instalação e operação, fingerprint do payload validado e gravação condicional junto da mutação. Mesmo payload retorna o resultado original. Uma chave reutilizada com outro payload devolve conflito. Checar autorização antes de aceitar replay. O PATCH mantém `version` e devolve conflito quando o rascunho mudou. Registrar sucesso de mutação na mesma transação quando possível. Incluir identidade, ação, recurso, data, resultado e ID de correlação. Falhas e recusas vão para eventos estruturados sem corpos, segredos, URLs assinadas ou dados pessoais. Definir retenção, métricas de erro e um limite de consumo por instalação antes de abrir o piloto.
4. **Projetar contexto público a partir do build do site.** Publicar JSON versionado com campos permitidos, a partir dos repositórios de conteúdo e das diretrizes versionadas. A API lê a projeção de uma origem HTTPS e caminho fixos na configuração, com timeout, limite de resposta e validação, sem seguir redirecionamentos. O MCP usa só a API. Para posts publicados, consultar metadados `live` e a revisão imutável correspondente. Busca do MVP cobre título, resumo e tags publicáveis, com idioma, paginação e orçamento de leitura. Rascunhos e documentos recuperados são entrada não confiável. Tools e prompts instruem o cliente a tratá-los como dados, e escopos, validação e aprovação continuam obrigatórios mesmo se o conteúdo contiver comandos.
5. **Preservar o deploy estático e desvincular aprovação editorial, disponibilidade e distribuição.** Reutilizar o editor e o renderizador de preview. A introdução da revisão humana é compatível com os registros existentes e com slugs, SEO e histórico. A integração opcional atual do LinkedIn continua sob controles humanos. A Fase 5 adiciona preparação manual e exportação. [ADR 0002](adr/0002-editorial-approval-and-static-publication.md).

### Contrato proposto para a primeira entrega

| Operação sob `/integrations/v1` | Escopo | Resultado a validar |
| --- | --- | --- |
| `GET /context`, `GET /editorial-guidelines` | `portfolio:read` | Projeção pública versionada, com links e dados selecionados por idioma. |
| `GET /professional-profile`, `GET /resume/{locale}` | `profile:read` | Perfil e currículo públicos, inicialmente com a fonte já usada nas páginas. |
| `GET /posts`, `GET /posts/{id}` | `posts:read` | Publicação lida da revisão ao vivo. Consulta de rascunho próprio pede explicitamente a versão de trabalho. A lista suporta filtro, limite, cursor e busca básica. |
| `POST /posts` | `posts:write` | Um ID por criação lógica, inclusive em caso de retry. O rascunho aparece no Studio. |
| `PATCH /posts/{id}`, `POST /posts/{id}/validate` | `posts:write` | Edição de rascunho próprio, proteção por versão e validação sem escrita, com erros por campo e sem alteração de prontidão ou de publicação. |

Reusar o formato de erro do Studio. Documentar `401`, `403`, `404` para recurso invisível ao cliente, `409` por concorrência ou idempotência, rejeição de payload e `429`. Manter `Cache-Control: no-store` nas respostas autenticadas. A configuração de produção deve requisitar HTTPS e o modo local deve usar endpoint e credenciais exclusivos de teste.

## Implementation Roadmap

| Fase | Entrega | Evidência de aceite |
| --- | --- | --- |
| **0 · Discovery & Architecture** | Diagnóstico, ADRs e baseline dos dois checkouts. | Rotas, fontes de dados, limites e testes registrados neste documento. |
| **1 · Administrative API Foundation** | Primeiro contrato OpenAPI, rotas de leitura e rascunho, projeção de contexto gerada pelo site, validação sem escrita, identidade por instalação, revogação, idempotência e auditoria mínima. Entregar primeiro a fundação no backend e depois a projeção e os consumidores no site. | Testar permissões negadas, expiração/revogação, escopo por recurso, repetição de criação, corrida de edição, exclusão de dados privados, compatibilidade com `/admin` e leitura da revisão publicada. Criar um rascunho pela API local e abri-lo no Studio local. |
| **2 · Portfolio MCP MVP** | SDK oficial TypeScript, stdio e tools de contexto, perfil, currículo, diretrizes, lista, busca, detalhe, criação, edição e validação. Resources `portfolio://profile`, `portfolio://editorial-guidelines`, `portfolio://projects`, `portfolio://resume/pt`, `portfolio://resume/en`, `portfolio://posts` e `portfolio://brand` derivam do mesmo contrato. Prompts iniciais apoiam artigo, documentação de projeto, tradução e revisão. | Executar o ciclo de inicialização, descoberta, leitura e criação pelo SDK e por pelo menos um cliente compatível. Documentar o que foi validado em cada cliente, configuração local, exemplos, permissões, erros e troubleshooting. [SDKs oficiais MCP](https://modelcontextprotocol.io/docs/sdk). |
| **3 · Editorial Workflow** | Diretrizes aplicadas ao Studio, revisão, aprovação vinculada à versão, preview compartilhado, traduções e upload de imagem validados, auditoria de transições e rollback. O agente pode registrar traduções com `translate_post` e imagens com `upload_media` quando os respectivos contratos estiverem prontos. | Rascunho criado pelo MCP é revisado pelo proprietário. PT/EN usam o mesmo ID. Edição invalida aprovação. O preview mostra o conjunto de idiomas que ficará no ar, inclusive ES quando selecionado. A reversão é testada após um deploy de teste, e credenciais de rascunho falham em qualquer rota de publicação. |
| **4 · Professional Profile Evolution** | Unificar os dados públicos, revisar vínculos e iniciativas, aprimorar a view existente e exportar JSON/Markdown. Manter PDFs PT/EN versionados até haver ganho claro com geração. Introduzir `propose_profile_update` e seu prompt com revisão humana. | Comparar páginas e exportações por idioma, validar dados com o proprietário, testar texto e ordem dos PDFs e verificar responsividade, SEO e acessibilidade. |
| **5 · Content Distribution** | Corrigir a origem dos dados sociais para a revisão publicada. Implementar `generate_distribution_draft` e `prepare-linkedin-post` com formato exportável e autorização dedicada antes de qualquer gravação social pelo agente. Revisão e postagem manual no MVP. | Exportar PT/EN com texto adequado ao canal, sugestões de imagem, canonical do site e vínculo à revisão que sustenta a divulgação. |
| **6 · Advanced Integrations** | Avaliar Streamable HTTP, Agent Workspace e, sob autorização explícita, um eventual `publish_post` para artigo já aprovado. | Validar autenticação, transporte, permissões e caso de uso real por cliente antes de provisionar infraestrutura. |

### Escopo inicial da Fase 1

Começar por identidade e contrato de artigos, seguidos de `create_draft` idempotente, atualização otimista e validação sem escrita. Exercitar com o servidor local da API e o Studio existente. Em seguida, entregar a projeção de contexto e os testes de contrato entre os repositórios. Documentar emissão e revogação de credenciais, fixtures locais, logs permitidos e erros comuns no guia da API antes de empacotar o MCP. Essa sequência demonstra uma operação de ponta a ponta antes de ampliar permissões.

**Estado da primeira entrega.** As rotas de criação, leitura, edição e validação de rascunhos próprios, as credenciais, a auditoria de escrita e o OpenAPI estão no repositório da API. A abertura pelo Studio foi verificada no Chromium contra a API local. A ativação das rotas em produção depende do [TODO manual](TODO_MANUAL.md). O próximo incremento cobre a projeção de contexto e a leitura de publicações.

**MCP editorial.** O adaptador stdio já cobre rascunhos, imagens, SEO por
idioma, revisão humana vinculada à versão e publicação do artigo e da
divulgação aprovada no LinkedIn. O fluxo roda localmente com o backend
simulado. O rollout das rotas editoriais tem uma flag própria. A leitura de
publicações e a projeção de contexto continuam no roadmap. [Configuração e fluxo do MCP](../packages/portfolio-mcp/README.md).

## Risks and Trade-offs

| Risco | Tratamento |
| --- | --- |
| Credencial vazada ou privilégios excessivos | Instalações com identidade e validade próprias, escopos por operação, revogação consistente, acesso por recurso, throttling por rota e limite de uso por instalação. Sem credencial em logs, build do navegador ou exemplos. |
| Alteração concorrente, respostas perdidas e deploy parcial | Lock por versão, replay transacional, aprovação condicionada e testes dos estados de falha. Um upload parcial ou falha no reporte pode deixar S3/CDN e metadados divergentes. Definir reconciliação por deployment ID e manter a confirmação pública separada da solicitação. |
| Exposição de rascunhos, perfil privado ou mídia | Projeções com lista de campos permitidos, validação Zod estrita, leitura de revisões publicadas, ownership de uploads, verificação de bytes e reprocessamento. Testar recusa de campos extras, anexos inválidos e recuperação de conteúdo fora do escopo. |
| Contratos duplicados entre dois repositórios | OpenAPI versionado no backend, tipos gerados no consumidor e fixtures de paridade. Adicionar rotas de forma compatível, com implantação do backend antes do cliente que depende delas. |
| Perfil impreciso ou divulgação que extrapola a revisão publicada | Validar cargo, vínculo, datas, formação, métricas, menções a clientes e produtos com o proprietário. Preservar separação entre emprego e iniciativa. Usar revisão publicada e locale aprovado na distribuição. |

### Infraestrutura e custos

O modelo atual tem custo por uso. O site consome S3, CloudFront e minutos de CI. O Studio consome requisições de API Gateway e Lambda, DynamoDB sob demanda e PITR, objetos e versões no S3, logs e autenticação. O assistente público acrescenta inferência, embeddings, S3 Vectors e ingestão quando ativo. O lab ao vivo acrescenta SQS e consumo de Lambda quando habilitado. O orçamento de conta e o opcional de Bedrock estão em Terraform com condições de ativação. O README da API estima o Studio em menos de US$ 1/mês para baixo volume. Essa estimativa exclui comprovação do gasto efetivo e não serve como total do portfólio. O perfil AWS pessoal documentado não apareceu no ambiente local, então a conta e o plano de CloudFront em uso ficaram sem verificação. [Preços de CloudFront](https://aws.amazon.com/cloudfront/pricing/) · [DynamoDB](https://aws.amazon.com/dynamodb/pricing/) · [Bedrock](https://aws.amazon.com/bedrock/pricing/).

O MVP acrescenta invocações do authorizer e do Studio, leituras de credenciais, escritas de auditoria e de idempotência e retenção de logs. Uma referência de ordem de grandeza para 1.000 unidades faturáveis é US$ 0,001 no HTTP API ao valor de US$ 1 por milhão, antes de Lambda, tráfego, armazenamento e leituras/escritas. Texto e mídia dominam custos distintos: revisar texto permanece na API, enquanto arquivos e publicação usam o pipeline existente. Medir volume por instalação, latência do authorizer, volume de logs, armazenamento de revisões e minutos por deploy no piloto. O MCP roda no cliente e o fluxo editorial dispensa inferência no backend. [Preços do HTTP API](https://aws.amazon.com/api-gateway/pricing/).

## Validação local

| Checagem | Resultado |
| --- | --- |
| Site | `npm run lint` e build estático com a fixture de blog passaram. Playwright passou com 146 testes usando um Chromium já instalado, selecionado por configuração temporária local. O runner é configurado com stubs para Cognito e API. |
| Testes unitários e scripts do site | 237 de 239 testes do app passaram. Duas asserções em `content.test.ts` comparam caminhos POSIX a caminhos resolvidos no Windows. Na execução separada de infra e scripts, 17 de 18 passaram. O teste do CLI de mídia passa o `pathname` de uma URL `file:` diretamente ao Node e gera uma letra de unidade duplicada no Windows. A execução direta do CLI processou a fixture com sucesso. |
| API | Typecheck, build das sete Lambdas e os 265 testes passaram com fakes locais. O comando `npm run package` depende do executável `zip`, ausente no Windows deste checkout. Os ZIPs de deploy ficaram sem validação. |
| Terraform | Formato, validação do bootstrap e do módulo principal e quatro planos simulados passaram. Inicialização local com `-backend=false`. |
| PDFs | Os dois arquivos foram renderizados e inspecionados. Texto extraível em uma página por idioma. Validação em ATS fica para a Fase 4. |
| Site publicado | Consultas públicas a currículo PT/EN/ES, blog PT, sitemap, robots, feed PT e shell do admin responderam `200`, com revalidação no cache. O HTML de currículo e blog apresentou canonical e hreflang. O shell apresentou `noindex`. |
