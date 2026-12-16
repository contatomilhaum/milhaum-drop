# Perguntas para Validação — `milhaum`

> Gerado pelo **Revisor** em 2026-12-16 (modo autônomo / `doc_level: "essencial"`).
> Responda cada pergunta abaixo preenchendo `**Resposta:**` caso queira orientar o próximo ciclo `/reversa-forward`.

---

## Pergunta 1

**Contexto:** Módulo `auth` — `User.accessTier` (`DEMO` | `ACTIVE`) em `prisma/schema.prisma` e `ProfileService.assertActiveSubscription` em `src/modules/auth/profile.service.ts:154-163`.
**Spec afetada:** [`_reversa_sdd/recuperacao-de-senha-e-perfil/design.md`]
**Pergunta:** Qual gateway ou fluxo (ex.: checkout Stripe/Mercado Pago ou liberação manual administrativa) será adotado para promover contas de `DEMO` para `ACTIVE`?
**Impacto:** Define contratos de webhook, tabela de assinaturas e expiração de plano na evolução do acesso `ACTIVE`.

**Resposta:** <!-- preencha aqui -->

---

## Pergunta 2

**Contexto:** Módulo `marketplaces` — `NoopMarketplaceSyncHook` em `src/modules/marketplaces/connection.service.ts:19-23`.
**Spec afetada:** [`_reversa_sdd/conexao-de-marketplaces/design.md`]
**Pergunta:** Ao conectar uma loja `ACTIVE`, a primeira sincronização de pedidos e anúncios deverá ocorrer de forma síncrona no callback ou enfileirada em job assíncrono em segundo plano?
**Impacto:** Determina se será necessária infraestrutura de fila/cron fora do ciclo de vida do Request Handler serverless na Vercel.

**Resposta:** <!-- preencha aqui -->

---

## Pergunta 3

**Contexto:** Módulo `management` — `NoopListingPublicationHook` e `setConnectionStatus` em `src/modules/management/listing.service.ts:837`.
**Spec afetada:** [`_reversa_sdd/construtor-de-anuncios/design.md`]
**Pergunta:** A publicação real de um `CatalogListing` nos marketplaces exigirá mapeamento de categorias/atributos obrigatórios por canal (ML, Shopee, TikTok) antes de alterar o status para `CONNECTED`?
**Impacto:** Define novos campos de metadados de categoria por canal em `CatalogListing` e validações prévias ao envio.

**Resposta:** <!-- preencha aqui -->

---

## Pergunta 4

**Contexto:** Módulo `dropshipping` — contratos `SupplierOrder*` em `src/modules/dropshipping/types.ts` e páginas placeholder `/vendas` e `/analitico`.
**Spec afetada:** [`_reversa_sdd/catalogo-e-favoritos-dropshipping/design.md`]
**Pergunta:** Na implementação de `Vendas > Meus Pedidos` (`sales-abc-orders`), qual será a sequência desejada para ativação das travas `CompletarPerfil` + `accessTier = ACTIVE` e para a migração das mídias de dropshipping (`dropshipping/`) do Vercel Blob para Cloudflare R2?
**Impacto:** Orienta a priorização e critérios de aceite da próxima feature `/reversa-forward` (`sales-abc-orders` vs. `analytics-dashboard`).

**Resposta:** <!-- preencha aqui -->
