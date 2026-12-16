# Lacunas Identificadas — `milhaum`

> Gerado pelo **Revisor** em 2026-12-16 (`doc_level: "essencial"` — lista mínima de lacunas `🔴` restantes).

Nenhuma lacuna bloqueia a reimplementação fiel do código atualmente em produção (`auth`, `marketplaces`, `management`, `dropshipping`). As 4 lacunas abaixo referem-se a extensões e módulos ainda em placeholder para o roadmap `/reversa-forward`:

1. **`recuperacao-de-senha-e-perfil` (`AccessTier`):** Não há fluxo implementado no código para promover um usuário de `DEMO` para `ACTIVE` (assinatura/checkout ou painel administrativo).
2. **`conexao-de-marketplaces` (`NoopMarketplaceSyncHook`):** A ativação de uma loja via OAuth não dispara sincronização real de pedidos ou anúncios externos (`lastSyncAt` permanece `null`).
3. **`construtor-de-anuncios` (`NoopListingPublicationHook`):** A ação `POST /api/management/listings/[id]/connect` opera apenas transição local `NOT_CONNECTED` → `CONNECTED`, sem publicar payload nas APIs de Mercado Livre, Shopee ou TikTok Shop.
4. **`catalogo-e-favoritos-dropshipping` + placeholders (`/vendas`, `/vendas/curva-abc`, `/analitico`):** Fronteiras `SupplierOrder*` estão definidas em `src/modules/dropshipping/types.ts`, mas o módulo de vendas/pedidos (`Vendas > Meus Pedidos`) e o painel analítico ainda renderizam `ModulePlaceholder`.
