# Construtor de Anúncios

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `construtor-de-anuncios` entrega.

## Visão Geral
Permite criar, editar, pesquisar, listar e excluir anúncios multicanal (`CatalogListing`) simples (1 item) ou em kit (N itens), combinando produtos próprios (`OWN`) e produtos do catálogo de dropshipping (`DROPSHIPPING`), com galeria de até 8 imagens e transição de status `NOT_CONNECTED` / `CONNECTED`.

## Responsabilidades
- Manter CRUD paginado de anúncios por usuário (`GET/POST /api/management/listings`, `PUT/DELETE /api/management/listings/[id]`). 🟢
- Resolver e validar composições de itens mistos (`OWN` e `DROPSHIPPING`), incluindo seleção opcional de variação e quantidade por item. 🟢
- Calcular automaticamente custos consolidados do anúncio (custo base e custo extra somados proporcionalmente em kits) e herança de campos em anúncios de item único. 🟢
- Gerenciar estado de conexão do anúncio (`NOT_CONNECTED` ↔ `CONNECTED`) com gancho desacoplado de publicação (`NoopListingPublicationHook`). 🟢

## Regras de Negócio
- **Composição 1..N (Simples vs. Kit):** Todo anúncio exige ao menos 1 `CatalogListingItem`; quando `items.length > 1`, `isKit` é automaticamente verdadeiro sem toggle manual (`listing.service.ts`). 🟢
- **Herança em item único:** Para anúncios de 1 item, campos como SKU do marketplace, título ou imagens podem herdar do produto/variação fonte quando omitidos no envio (`listing.service.ts`). 🟢
- **Soma de custos no kit:** `costPrice` e `extraCost` totais são computados somando `(custo unitário + extra) * quantity` dos itens vinculados (considerando override de custo da variação quando presente em `OWN`). 🟢
- **Limite de imagens:** Cada anúncio aceita no máximo 8 imagens (`images.length <= 8`), validadas com `validateSafeImageUrl` (`listing.service.ts`). 🟢
- **Origem DROPSHIPPING ativa:** Itens com `sourceType = "DROPSHIPPING"` exigem `SupplierProduct` existente e com `active = true`; itens `OWN` exigem produto ativo (`deletedAt === null`) pertencente ao próprio usuário (`listing.service.ts:383-553`). 🟢
- **Estado inicial mock:** Novos anúncios nascem como `NOT_CONNECTED` e alternam via `setConnectionStatus` (`POST /api/management/listings/[id]/connect`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listagem paginada de anúncios com filtro por busca e canal alvo | Must | Retorna `PublicCatalogListingDto` com itens resolvidos e custos calculados |
| RF-02 | Criação/edição de anúncio simples ou kit com itens `OWN` e/ou `DROPSHIPPING` | Must | Valida propriedade/atividade dos itens, calcula custos e persiste até 8 imagens |
| RF-03 | Transição de status `NOT_CONNECTED` / `CONNECTED` (`setConnectionStatus`) | Should | Atualiza status em banco, grava auditoria e dispara `ListingPublicationHook` |
| RF-04 | Entrada direta via query `?dropshippingProductId=<id>` vinda do catálogo de dropshipping | Should | Abre formulário pré-vinculando o produto de fornecedor selecionado |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Isolamento multi-tenant (`listing.userId === userId`) e validação anti-SSRF em todas as imagens | `src/modules/management/listing.service.ts`, `src/lib/storage/image-validation.ts` | 🟢 |
| Integridade | Verificação explícita de pertencimento da variação ao produto/fornecedor referenciado antes de salvar | `src/modules/management/listing.service.ts:383-553` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um seller combinando 1 produto próprio (2 unidades) e 1 produto de dropshipping ativo (1 unidade)
Quando enviar POST /api/management/listings com imagens válidas (<= 8)
Então o anúncio é criado com status NOT_CONNECTED, isKit=true e custo total igual à soma ponderada dos itens

Dado um usuário tentando vincular um InternalProduct de outro usuário em um anúncio
Quando executar createListing ou updateListing
Então a API recusa a operação sem criar vínculo indevido

Dado um anúncio com 9 imagens no payload
Quando enviar POST /api/management/listings
Então a validação Zod rejeita com HTTP 400 VALIDATION_ERROR
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Composição `OWN` + `DROPSHIPPING` e cálculo de custos (RF-01, RF-02) | Must | Núcleo operacional que integra os catálogos próprio e de fornecedores |
| Entrada direta pelo catálogo de dropshipping (RF-04) | Should | Fluxo principal após remoção de pedidos diretos na tela de dropshipping |
| Status mock `NOT_CONNECTED`/`CONNECTED` (RF-03) | Should | Prepara UI e modelo de dados até a integração real de publicação |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/management/listing.service.ts` | `ListingService`, `NoopListingPublicationHook` | 🟢 |
| `src/modules/management/types.ts` | `createListingSchema`, `updateListingSchema`, `PublicCatalogListingDto` | 🟢 |
| `src/modules/management/prisma-management.repository.ts` | `PrismaManagementRepository` | 🟢 |
| `src/components/management/ListingFormModal.tsx` | Formulário com seleção `OWN` + `DROPSHIPPING` e galeria 8 imagens | 🟢 |
