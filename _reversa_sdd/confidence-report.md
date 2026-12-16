# Relatório de Confiança — `milhaum`

> Gerado pelo **Revisor** em 2026-12-16 (`doc_level: "essencial"`, sem revisão cruzada externa).

---

## Resumo Geral

| Nível | Quantidade | Percentual |
|-------|-----------|------------|
| 🟢 CONFIRMADO | 206 | 95,4% |
| 🟡 INFERIDO   | 6 | 2,8% |
| 🔴 LACUNA     | 4 | 1,9% |
| **Total**     | **216** | **100%** |

**Confiança geral:** **96,8%** (97% arredondado — cálculo: `(206 + 6 × 0,5) / 216 × 100`)

---

## Por Unit SDD

| Unit (`_reversa_sdd/<unit>/`) | 🟢 | 🟡 | 🔴 | Confiança |
|---|---|---|---|---|
| `autenticacao-e-sessao/` (`requirements`, `design`, `tasks`) | 42 | 2 | 0 | 97,7% |
| `recuperacao-de-senha-e-perfil/` (`requirements`, `design`, `tasks`) | 36 | 0 | 1 | 97,3% |
| `conexao-de-marketplaces/` (`requirements`, `design`, `tasks`) | 35 | 1 | 1 | 95,9% |
| `gestao-de-produtos-proprios/` (`requirements`, `design`, `tasks`) | 31 | 2 | 0 | 97,0% |
| `construtor-de-anuncios/` (`requirements`, `design`, `tasks`) | 28 | 0 | 1 | 96,6% |
| `catalogo-e-favoritos-dropshipping/` (`requirements`, `design`, `tasks`) | 34 | 1 | 1 | 95,8% |

---

## Lacunas Pendentes 🔴

Itens não implementados no código atual (todos concentrados em integrações futuras planejadas para próximas features `/reversa-forward`):

1. **`recuperacao-de-senha-e-perfil/` — Promoção `DEMO` → `ACTIVE`:** Sem fluxo/endpoint de checkout ou assinatura no código atual (`questions.md#pergunta-1`).
2. **`conexao-de-marketplaces/` — `NoopMarketplaceSyncHook`:** Hook após OAuth permanece no-op, sem sincronizar pedidos/anúncios (`questions.md#pergunta-2`).
3. **`construtor-de-anuncios/` — `NoopListingPublicationHook`:** Status `CONNECTED` atual é local/mock, sem envio real às APIs dos marketplaces (`questions.md#pergunta-3`).
4. **`catalogo-e-favoritos-dropshipping/` — `SupplierOrderFulfillmentBoundary`:** Fronteira tipada pronta, aguardando implementação de `Vendas > Meus Pedidos` (`questions.md#pergunta-4`).

Ver detalhes em [gaps.md](file:///c:/Users/hstrg/projetos/milhaum/_reversa_sdd/gaps.md) e [questions.md](file:///c:/Users/hstrg/projetos/milhaum/_reversa_sdd/questions.md).

---

## Recomendações

- [x] Revisão cruzada interna corrigiu divergências detectadas entre specs e código real (ver Histórico abaixo).
- [ ] Priorizar o alinhamento das 4 perguntas em `_reversa_sdd/questions.md` antes de iniciar novas features em `/reversa-forward` (`Vendas`, `Publicação` e `Assinaturas`).

---

## Histórico de Reclassificações e Correções na Revisão

| Origem | Ajuste Aplicado | Evidência Verificada |
|---|---|---|
| `construtor-de-anuncios/` e `catalogo-e-favoritos-dropshipping/` | Query param corrigido de `?newFromDropshipping=` para `?dropshippingProductId=` | `src/components/dropshipping/ProductDetailClient.tsx:101`, `DropshippingHubClient.tsx:244` |
| `catalogo-e-favoritos-dropshipping/`, `code-analysis.md`, `domain.md`, `architecture.md` | Nomes de campos corrigidos para `active`, `description`, `mainImageUrl` e `imageUrls` (com `galleryImages` apenas montado no client) | `prisma/schema.prisma:331-352`, `ProductDetailClient.tsx:39-45` |
| `domain.md`, `.reversa/context/modules.json` | Método do `ListingService` corrigido de `connectListingMock` para `setConnectionStatus` | `src/modules/management/listing.service.ts:837`, `src/app/api/management/listings/[id]/connect/route.ts:18` |
