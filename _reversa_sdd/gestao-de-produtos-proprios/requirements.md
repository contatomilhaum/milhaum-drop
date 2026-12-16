# Gestão de Produtos Próprios

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `gestao-de-produtos-proprios` entrega.

## Visão Geral
Permite que o seller cadastre, pesquise, edite e remova produtos próprios (`InternalProduct`) com variações multi-eixo (`ProductVariant`), importe/atualize catálogos via planilhas `.xlsx`/`.csv` e envie imagens validadas para object storage.

## Responsabilidades
- Manter CRUD paginado de produtos próprios e variações por usuário autenticado (`GET/POST /api/management/products`, `PUT/DELETE /api/management/products/[id]`). 🟢
- Gerar variações automaticamente no servidor pelo produto cartesiano de eixos (`buildVariantsFromAxes`) quando `variants` explícitas não forem enviadas. 🟢
- Validar e enviar imagens JPG/PNG/WebP (até 5 MB) para Vercel Blob ou armazenamento local com pasta configurável (`products/` ou `dropshipping/`). 🟢
- Disponibilizar modelo oficial de planilha, pré-visualização com relatório de erros por linha e confirmação transacional em lote (`/api/management/products/import/{template,preview,confirm}`). 🟢

## Regras de Negócio
- **Unicidade de SKU por usuário:** `internalSku` e todos os `variantSku` ativos devem ser únicos por usuário (case-insensitive); nenhuma variação pode repetir o `internalSku` do produto pai (`product.service.ts:63-124`). 🟢
- **Exclusão segura com vínculo em anúncios:** Se `linkedListingsCount > 0` e `confirmUnlink` não for verdadeiro, `deleteProduct` bloqueia com HTTP 409 `PRODUCT_LINKED_TO_LISTINGS`; com confirmação, executa soft-delete (`deletedAt`) e desvincula itens (`product.service.ts:312-324`). 🟢
- **Planilha e anti-injection:** Máximo de 5 MB; exige colunas `sku_interno`, `titulo` e `preco_custo`; valida existência do `sku_pai` na planilha ou no banco; sanitiza células contra Formula Injection (`=`, `+`, `-`, `@`) e aceita decimais PT-BR (`product-import.service.ts`). 🟢
- **Validação binária de imagens:** Upload verifica assinatura binária real (magic bytes JPG/PNG/WebP até 5 MB) confiando nos bytes mesmo quando extensão divergir; URLs externas passam por proteção anti-SSRF (`image-validation.ts`, `object-storage.ts`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listagem paginada e busca de produtos próprios com contador `linkedListingsCount` | Must | Retorna produtos ativos do usuário com variações e total de anúncios vinculados |
| RF-02 | Criação e edição de produto com eixos de variação / SKUs individuais | Must | Gera variações cartesianas quando omitidas e bloqueia colisão de SKU com HTTP 409 |
| RF-03 | Exclusão lógica com trava de confirmação se vinculado a anúncios | Must | Exige `confirmUnlink` quando há anúncios vinculados antes de aplicar soft-delete |
| RF-04 | Importação em massa via `.xlsx` / `.csv` (template, preview e confirm) | Should | Valida linha a linha, identifica novos vs. existentes e aplica `duplicatePolicy` |
| RF-05 | Upload de imagens JPG/PNG/WebP até 5 MB (`POST /api/management/uploads/image`) | Should | Valida magic bytes e salva em `VercelBlobStorageProvider` (prod) ou `LocalDiskStorageProvider` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Neutralização de Formula Injection em CSV/XLSX (`sanitizeSpreadsheetTextCell`, `escapeFormulaCellForExport`) | `src/modules/management/product-import.service.ts`, `types.ts` | 🟢 |
| Segurança | Verificação de magic bytes + anti-SSRF + limite de 5 MB em uploads e planilhas | `src/lib/storage/object-storage.ts`, `src/app/api/management/uploads/image/route.ts` | 🟢 |
| Performance | Timeout de 15s no upload PUT para `blob.vercel-storage.com` | `src/lib/storage/object-storage.ts:177-178` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um usuário criando produto com eixos Cor=[Preto, Branco] e Tamanho=[P, M] sem lista manual de variantes
Quando enviar POST /api/management/products
Então 4 variações cartesianas são geradas com SKUs derivados e persistidas atomicamente

Dado um produto vinculado a 2 anúncios ativos
Quando o usuário solicitar DELETE /api/management/products/:id sem confirmUnlink=true
Então a API retorna HTTP 409 PRODUCT_LINKED_TO_LISTINGS preservando produto e vínculos

Dado um arquivo .xlsx com uma linha contendo sku_pai inexistente na planilha e no banco
Quando enviar POST /api/management/products/import/preview
Então a linha é reportada em errors com o número da linha (rowNumber) sem impedir o preview das válidas
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| CRUD + Unicidade de SKU + Exclusão segura (RF-01, RF-02, RF-03) | Must | Núcleo de estoque/custo consumido diretamente pelos anúncios |
| Upload validado de imagem e importação em planilha (RF-04, RF-05) | Should | Acelera onboarding de catálogo sem impedir cadastro manual |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/management/product.service.ts` | `ProductService`, `buildVariantsFromAxes` | 🟢 |
| `src/modules/management/product-import.service.ts` | `ProductImportService` | 🟢 |
| `src/modules/management/prisma-management.repository.ts` | `PrismaManagementRepository` | 🟢 |
| `src/lib/storage/object-storage.ts` | `VercelBlobStorageProvider`, `LocalDiskStorageProvider` | 🟢 |
| `src/lib/storage/image-validation.ts` | `assertSafeImageUrl`, detecção por magic bytes | 🟢 |
