# Investigation: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`

## 1. Análise do Codebase Atual (`004-dropshipping-catalog`)

### 1.1 Modelos e DTOs (`prisma/schema.prisma`, `src/modules/dropshipping/types.ts`)
- `SupplierProduct` já possui `mainImageUrl`, `imageUrls`, `description`, `brand`, `ncm`, `weightKg`, `heightCm`, `widthCm`, `lengthCm`, `hasVariants`, `stockQuantity`, `trackQuantity`, `active`.
- `SupplierVariantInventory` possuía `imageUrl` na migração `0006`, nunca exposto na tabela da UI e agora explicitamente removido pela decisão `2b` (*"Não salvar imagem exclusiva por variação, as imagens de cada variação devem estar salvas junto com as imagens principais do produto"*).
- `DropshippingRepository` ainda não possui um método dedicado `findActiveCatalogProductDetailForUser(userId, supplierProductId)` que retorne produto + variantes + `savedAt` em uma única consulta.

### 1.2 UI (`src/components/dropshipping/SupplierProductCard.tsx`)
- Atualmente o card mostra imagem (`h-20 w-20`), `supplierSku`, `supplierName`, `title` com `line-clamp-2`, preço de custo, resumo de estoque, badges curtas (`brand`, `ncm`, `weightKg`), sanfona `"Ver variações"`, botão `"Adicionar aos anúncios"` e botão de coração (`Meus Favoritos`).
- O card não tem link para página de detalhes, nem exibe `description`, nem `Altura/Largura/Comprimento Embalagem (cm)`, nem galeria/carrossel das múltiplas fotos do produto (`imageUrls`).

### 1.3 Download de imagens em tamanho original (`3d`)
- Imagens do catálogo ficam armazenadas em `/uploads/dropshipping/...` (desenvolvimento) ou no Vercel Blob (`https://*.public.blob.vercel-storage.com/...`, que serve headers CORS permissivos por padrão).
- Para garantir experiência consistente mesmo em URLs externas diversas:
  1. Para **baixar imagem atual** (ou **baixar todas as imagens**), o navegador busca via `fetch(url)` → converte para `Blob` → cria `URL.createObjectURL(blob)` → dispara download em `<a download="<sku>-<idx>.<ext>">` e revoga o object URL em seguida.
  2. Se algum host externo bloquear CORS no `fetch`, faz fallback seguro abrindo a imagem original em nova aba (`window.open(url, "_blank", "noopener,noreferrer")`) e exibindo aviso amigável.

### 1.4 Imagens de amostra para o catálogo inicial
- Os 5 produtos de `INITIAL_DROPSHIPPING_CATALOG` foram criados em `004` com `mainImageUrl: null, imageUrls: []`.
- Criar pequenas imagens PNG válidas em `public/uploads/dropshipping/samples/` (2 a 3 imagens por produto de amostra) permite que o usuário valide imediatamente o carrossel interativo e o download de imagens em tamanho original tanto localmente quanto na Vercel.

## 2. Referências
- `_reversa_forward/004-dropshipping-catalog/roadmap.md`
- `_reversa_sdd/addenda/004-dropshipping-catalog.md`
- `src/modules/dropshipping/types.ts`
- `src/components/dropshipping/SupplierProductCard.tsx`
