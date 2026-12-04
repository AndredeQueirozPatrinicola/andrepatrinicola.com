# ADR 0002 — Aprovação editorial e publicação estática

**Status** · Proposta da Fase 0. A aplicação do gate de aprovação pertence à Fase 3.

## Contexto

Um artigo tem um ID, rascunhos localizados, revisões imutáveis, `pending` e
`live`. O Studio já diferencia o texto editável da revisão visível no site.
`publishing` descreve o deploy em andamento. A distribuição social tem seu
próprio ciclo de vida.

## Decisão

- Manter um ID por artigo e uma variante por idioma. Introduzir o estado da
  revisão editorial (`draft`, `in_review`, `approved`) junto dos estados
  operacionais existentes. Mostrar `Published` a partir de `live` e
  `Archived` a partir do arquivamento. Um artigo publicado pode ter uma nova
  revisão editorial em paralelo. Manter `translationStatus` como prontidão
  de cada idioma, com aprovação humana registrada por versão e idiomas.
- O proprietário revisa o snapshot do rascunho no preview do Studio. A
  aprovação registra autor, data, versão e o conjunto de idiomas revisado.
  Salvar ou restaurar conteúdo invalida a aprovação da versão anterior. O
  serviço de publicação verifica essa aprovação junto com a versão, de forma
  condicional, antes de reservar slugs ou solicitar deploy. Um `202` identifica
  uma solicitação. O reporte de sucesso continua sendo a confirmação de `live`.
- Conservar snapshot, GitHub Actions, S3 e CloudFront. Tratar a restauração
  como edição de rascunho seguida de revisão, aprovação e deploy quando se
  deseja voltar no site. Mostrar ao operador o último estado confirmado e a
  solicitação em andamento sem confundir revisão editorial com deploy.
- A distribuição usa o conteúdo da revisão publicada e a URL canônica da
  variante no próprio site. A revisão e o idioma ficam vinculados a cada
  rascunho social. Revalidar a variante antes de aprovar ou exportar uma
  divulgação. Preservar a ação humana de copiar e registrar a publicação.

## Migração e consequências

Artigos existentes preservam seus slugs, `live`, histórico e revisões. Na
ausência de metadados editoriais, o rascunho ainda não aprovado deve poder
entrar em revisão, sem suspender o conteúdo que já está no ar. Introduzir o
gate com UI e API compatíveis e sem mexer no protocolo do deploy. Adotar a
proteção em todo caminho que inicia uma nova publicação, inclusive `/admin`,
antes de conceder `posts:publish` a qualquer integração. O deploy continua
assíncrono e operações S3/CDN e DynamoDB exigem reconciliação em caso de falha
após o início do upload.
