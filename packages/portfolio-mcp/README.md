# Portfolio Studio MCP

Servidor MCP local em stdio para editar e revisar rascunhos do portfólio.
O processo usa o SDK oficial e chama a API do Studio por HTTPS. Para
desenvolvimento, aceita HTTP em loopback.

## Executar

Na API, `npm run dev:memory -- --editorial-integration` cria uma credencial
local temporária com os escopos da demonstração. Use o token apenas no cliente.
Para configurar o MCP em um cliente que aceita processos stdio, use Node.js
22.12 ou posterior e o caminho absoluto do arquivo de entrada:

```json
{
  "mcpServers": {
    "portfolio-studio": {
      "command": "node",
      "args": ["C:/dev/andrepatrinicola.com/packages/portfolio-mcp/src/main.mjs"],
      "env": {
        "PORTFOLIO_API_URL": "http://localhost:3001",
        "PORTFOLIO_MEDIA_DIR": "C:/dev/andrepatrinicola.com/.studio-media"
      }
    }
  }
}
```

Disponibilize `PORTFOLIO_TOKEN` no ambiente passado ao processo MCP pelo
gerenciador de segredos do cliente. Adapte o formato de configuração ao
cliente. `PORTFOLIO_MEDIA_DIR` limita os arquivos que o MCP pode enviar. A
ferramenta recebe apenas caminhos relativos a esse diretório e recusa links
simbólicos que saiam dele. O servidor foi validado via SDK stdio. A
configuração de Codex ou Claude Code pode ser testada pelo respectivo usuário.

## Fluxo editorial

1. Consulte `get_draft` e a versão atual, ou crie um rascunho com
   `create_draft` e uma chave de idempotência por criação lógica.
2. Use `update_draft` para atualizar os idiomas. Cada variante enviada contém
   o documento estruturado e seus metadados. As outras variantes são
   preservadas. Use `update_seo` para ajustar slug, título ou descrição sem
   reenviar o corpo.
3. Envie a capa com `upload_image`, incluindo alt localizado. Use
   `attach_image` com destino `cover` para a capa do artigo, ou `social`
   com um idioma para uma imagem Open Graph específica. `get_seo` verifica
   os metadados efetivos, canonical, tamanho da imagem, alt e campos faltantes.
   O site gera sitemap, RSS, hreflang e dados estruturados no deploy.
4. Valide a versão e chame `request_approval` com os idiomas desejados.
   O proprietário revisa e aprova essa versão no Studio. Qualquer edição
   posterior exige nova revisão, inclusive ajustes de SEO ou imagem.
5. Considere o artigo no ar somente quando `get_post_status` confirmar
   `live`. `publish_article` requer o ID de revisão aprovado, a versão
   correspondente e o escopo de publicação. A resposta devolve o ID do deploy.
6. Use `create_linkedin_draft` a partir de um idioma já no ar.
   `update_linkedin_draft` permite ajustar o texto. O proprietário aprova
   a divulgação no Studio. Vale uma aprovação específica para esse texto.
   `publish_linkedin` usa a integração oficial já configurada no backend.
   Em falha incerta, consulte `get_linkedin_draft` antes de qualquer tentativa.

O prompt `review-publication` orienta esse fluxo. O cliente trata textos
recuperados dos artigos como dados. O backend aplica propriedade, escopos,
versões e aprovações a cada operação.

## Escopos

| Escopo | Ferramentas |
| --- | --- |
| `posts:read` | Consultar rascunho, SEO e estado do artigo |
| `posts:write` | Criar, editar, validar e solicitar revisão |
| `media:write` | Enviar imagem validada e vincular capa ou Open Graph |
| `posts:publish` | Iniciar publicação de versão aprovada |
| `social:write` | Criar, consultar e editar divulgação no LinkedIn |
| `social:publish` | Publicar divulgação aprovada pela API do LinkedIn |

Para testar o cliente stdio, execute `npm test --workspace @andrepatrinicola/portfolio-mcp`
na raiz do site.
