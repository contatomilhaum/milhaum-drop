# Domínio e Regras de Negócio — `milhaum`

> Gerado pelo **Detetive** (`/reversa`, nível `essencial`) a partir de arqueologia Git (`83f3473..15be512` + alterações locais de `005`), código de domínio em `src/modules/` e `prisma/schema.prisma`.
>
> **Escala de Confiança:** 🟢 CONFIRMADO (evidência direta no código/schema) | 🟡 INFERIDO (deduzido por comportamento/histórico) | 🔴 LACUNA (pendente de implementação ou decisão futura)

---

## 1. Glossário do Domínio

| Termo | Definição no Sistema | Confiança |
| :--- | :--- | :--- |
| **Seller / Usuário (`User`)** | Vendedor online autenticado na plataforma, identificado por UUID, e-mail normalizado e opcionalmente `googleSub` e `cpf`. | 🟢 CONFIRMADO |
| **Tier de Acesso (`AccessTier`)** | Classificação da conta em `DEMO` (padrão ao cadastrar) ou `ACTIVE` (assinatura ativa exigida para OAuth de marketplaces e operações futuras de publicação/pedidos). | 🟢 CONFIRMADO |
| **Loja Conectada (`MarketplaceConnection`)** | Integração OAuth 2.0 entre um usuário `ACTIVE` e uma conta externa (`externalSellerId`) em `MERCADO_LIVRE`, `SHOPEE` ou `TIKTOK_SHOP`. | 🟢 CONFIRMADO |
| **Produto Próprio (`InternalProduct`)** | Item cadastrado pelo próprio seller com `internalSku`, custo (`costPrice`), `extraCost`, dados fiscais (`ncm`), logísticos (`weightKg`, dimensões) e variações opcionais (`ProductVariant`). | 🟢 CONFIRMADO |
| **Variação (`ProductVariant` / `SupplierVariantInventory`)** | Sub-item derivado de atributos combinados (ex.: `Cor=Preto \| Tamanho=M`). Em `management`, possui SKU e custo próprios opcionais; em `dropshipping`, controla estoque sem imagem exclusiva (desde migration `0007`). | 🟢 CONFIRMADO |
| **Anúncio (`CatalogListing`)** | Registro multicanal preparado pelo seller (até 8 imagens), composto por 1 item simples ou N itens em kit (`CatalogListingItem`), ligando produtos `OWN` e/ou `DROPSHIPPING`. | 🟢 CONFIRMADO |
| **Catálogo de Fabricantes (`SupplierProduct`)** | Catálogo global compartilhado de produtos de dropshipping com `baseCostPrice`, galeria (`mainImageUrl` + `imageUrls`), `description` completa e disponibilidade por variação. | 🟢 CONFIRMADO |
| **Meus Favoritos (`UserSavedCatalogItem`)** | Lista pessoal de curadoria do seller sobre o catálogo de dropshipping (renomeada de `"Meus Anúncios"` no commit `15be512` para evitar colisão conceitual com `CatalogListing`). | 🟢 CONFIRMADO |

---

## 2. Arqueologia Git e Decisões Históricas

| Commit / Marco | Decisão / Mudança Identificada | Confiança |
| :--- | :--- | :--- |
| `83f3473` | Fundação modular em TypeScript com módulos `auth` e `marketplaces`, cifragem AES-256-GCM de tokens e rate limit em banco. | 🟢 CONFIRMADO |
| `ca1fb29` | Validação de upload passa a confiar nos **magic bytes** reais do arquivo (JPG/PNG/WebP), ignorando extensão inconsistente do nome original. | 🟢 CONFIRMADO |
| `860a50c` / `4b1aa51` | Simplificação de custos por variação, remoção do toggle manual de "kit" (um anúncio passa a ser kit automaticamente quando `items.length > 1`) e geração server-side de variações via `buildVariantsFromAxes`. | 🟢 CONFIRMADO |
| `b0cf2a2` | Estado de publicação do anúncio modelado como `NOT_CONNECTED` / `CONNECTED` com gancho mock (`NoopListingPublicationHook`) antes da publicação real em APIs externas. | 🟢 CONFIRMADO |
| `0b99ee9` | Entrada do módulo `dropshipping` com pasta dedicada `"dropshipping"` em `ObjectStorageProvider` e remoção explícita da criação direta de pedido a partir do produto de dropshipping (movida para escopo futuro de `Vendas > Meus Pedidos`). | 🟢 CONFIRMADO |
| `15be512` | Renomeação da aba salva de `"Meus Anúncios"` para `"Meus Favoritos"` e inversão dos botões do card: botão principal aciona `"Adicionar aos anúncios"` e botão secundário vira ícone de coração (toggle favorito). | 🟢 CONFIRMADO |
| | Local (pós-`15be512`, feature `005`) | Página individual `/dropshipping/[id]` na mesma aba, carrossel unificado de imagens (`imageUrls` absorve imagens de variação na migration `0007`) e download das imagens em resolução original. | 🟢 CONFIRMADO |

---

## 3. Regras de Negócio Principais

### Autenticação, Segurança e Perfil (`auth`)
- **RN-AUTH-01 (Tier inicial):** Todo usuário criado via cadastro local ou Google OAuth inicia com `accessTier = "DEMO"`. 🟢 CONFIRMADO
- **RN-AUTH-02 (Isolamento Google-only):** Contas sem `passwordHash` (`null`) não fazem login por senha nem geram token de recuperação; a solicitação de reset envia e-mail orientando o uso de "Continuar com Google" sem revelar existência na resposta HTTP. 🟢 CONFIRMADO
- **RN-AUTH-03 (Força bruta e cotas):** Mais de 5 falhas de login em 15 minutos bloqueia novas tentativas por 15 minutos por e-mail e IP; recuperação de senha impõe cooldown de 60s e limite de 3 solicitações por hora. 🟢 CONFIRMADO
- **RN-AUTH-04 (Sessão deslizante):** Cookie opaco `milhaum_session` dura 30 dias e renova o prazo quando `lastSeenAt` ultrapassa 1 hora (`SLIDING_REFRESH_INTERVAL_MS`). 🟢 CONFIRMADO
- **RN-AUTH-05 (Perfil e CPF):** CPF é validado pelos dígitos verificadores e deve ser único no sistema (`409`); ao salvar dados pessoais e endereço válidos, `profileCompleted` torna-se `true`. 🟢 CONFIRMADO

### Marketplaces e Tokens (`marketplaces`)
- **RN-MKT-01 (Trava de assinatura — RF-09):** Apenas usuários com `accessTier === "ACTIVE"` podem conectar ou reconectar lojas (`403 SUBSCRIPTION_REQUIRED`). 🟢 CONFIRMADO
- **RN-MKT-02 (Exclusividade de loja — RN-06):** A mesma combinação `(marketplace, externalSellerId)` não pode permanecer vinculada (status diferente de `DISCONNECTED`) a dois usuários distintos (`409 STORE_ALREADY_CONNECTED`, auditado como `CONFLICT_BLOCKED`). 🟢 CONFIRMADO
- **RN-MKT-03 (Refresh deduplicado e otimista):** Tokens com menos de 5 minutos para expirar são renovados uma única vez em paralelo via `inFlightRefreshes` e persistidos com trava otimista (`expectedUpdatedAt`); revogação externa força status `REAUTH_REQUIRED`. 🟢 CONFIRMADO

### Produtos, Importação e Anúncios (`management`)
- **RN-MGT-01 (Unicidade de SKU):** `internalSku` e `variantSku` não podem colidir entre si nem repetir qualquer SKU ativo do mesmo usuário (case-insensitive). 🟢 CONFIRMADO
- **RN-MGT-02 (Exclusão segura):** Produtos ligados a anúncios exigem confirmação explícita (`confirmUnlink = true`, senão `409 PRODUCT_LINKED_TO_LISTINGS`) e passam por exclusão lógica (`deletedAt`). 🟢 CONFIRMADO
- **RN-MGT-03 (Anúncio Simples vs. Kit):** Um anúncio tem `1..N` itens (`OWN` ou `DROPSHIPPING`). Quando há 1 item, campos omitidos podem herdar do item fonte; com `> 1` item, trata-se de kit com soma ponderada de `costPrice` e `extraCost` por quantidade. Máximo de 8 imagens por anúncio. 🟢 CONFIRMADO
- **RN-MGT-04 (Importação segura):** Planilhas `.xlsx`/`.csv` até 5 MB são pré-visualizadas com neutralização de Formula Injection (`=`, `+`, `-`, `@`) e validadas contra SKUs pais existentes no arquivo ou no catálogo. 🟢 CONFIRMADO

### Catálogo de Dropshipping (`dropshipping`)
- **RN-DRP-01 (Sem pedido direto no catálogo):** O seller não gera pedido direto na página de dropshipping; as ações permitidas são favoritar (`Meus Favoritos`) e iniciar criação de anúncio (`/gerenciamento/anuncios?dropshippingProductId=<id>`). 🟢 CONFIRMADO
- **RN-DRP-02 (Galeria unificada):** Variações de fornecedor não carregam `imageUrl` exclusivo; todas as imagens ficam consolidadas em `mainImageUrl` / `imageUrls` do produto para exibição e download em tamanho original. 🟢 CONFIRMADO
- **RN-DRP-03 (Paginação de favoritos):** `Meus Favoritos` pagina fixamente em 10 itens por página e ajusta automaticamente para a última página válida se um item removido esvaziar a página atual. 🟢 CONFIRMADO

---

## 4. Modelo de Acesso (Matriz Simplificada)

> O sistema adota **isolamento por proprietário (`userId`)** combinado ao nível de assinatura **`AccessTier` (`DEMO` | `ACTIVE`)**, sem papéis administrativos multi-usuário nesta versão.

| Recurso / Ação | Visitante | `DEMO` (autenticado) | `ACTIVE` (autenticado) | Confiança |
| :--- | :---: | :---: | :---: | :--- |
| Login, Cadastro, Google OAuth, Recuperação de Senha | Permitido | Permitido | Permitido | 🟢 CONFIRMADO |
| Perfil (`/perfil`), Completude e Dados Cadastrais | Negado (redirect/401) | Apenas próprio perfil | Apenas próprio perfil | 🟢 CONFIRMADO |
| Produtos Próprios, Planilhas, Upload e Anúncios Locais | Negado (401) | Apenas seus registros | Apenas seus registros | 🟢 CONFIRMADO |
| Catálogo Dropshipping, Detalhes e Meus Favoritos | Negado (401) | Leitura global + favoritos próprios | Leitura global + favoritos próprios | 🟢 CONFIRMADO |
| Visualizar Lojas Conectadas (`GET /api/marketplaces`) | Negado (401) | Apenas próprias (leitura) | Apenas próprias | 🟢 CONFIRMADO |
| Conectar / Reconectar Marketplace (`connect` / `callback`) | Negado (401) | **Bloqueado (403 `SUBSCRIPTION_REQUIRED`)** | Permitido | 🟢 CONFIRMADO |
| Publicação real de anúncios / Registro de pedidos (`Vendas`) | — | 🔴 LACUNA (pendente) | 🔴 LACUNA (pendente) | 🔴 LACUNA |

---

## 5. Lacunas e Pontos Pendentes (🔴 LACUNA)

1. **Módulos `Vendas` (`/vendas`, `/vendas/curva-abc`) e `Analítico` (`/analitico`):** Páginas ainda renderizam `ModulePlaceholder`; lógica de pedidos, `SupplierOrderFulfillmentBoundary` e dashboards de Curva ABC ainda não implementados.
2. **Publicação real em Marketplaces:** `NoopMarketplaceSyncHook` e `NoopListingPublicationHook` não realizam chamadas reais de listagem/publicação nas APIs de Mercado Livre, Shopee e TikTok Shop; conexão de anúncios usa `setConnectionStatus` local.
3. **Fluxo de ativação de assinatura (`DEMO` → `ACTIVE`):** Não há checkout ou painel administrativo implementado no código para promover `accessTier` de `DEMO` para `ACTIVE`.
4. **Migração Blob → Cloudflare R2:** `ObjectStorageProvider` usa Vercel Blob/local hoje; adaptação para R2 permanece como extensão futura.
