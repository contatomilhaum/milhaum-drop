# Gestão de Produtos Próprios — Tarefas de Implementação

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`).

## Pré-requisitos
- [ ] Tabelas `internal_products`, `product_variants` e `management_audit_logs` disponíveis
- [ ] `BLOB_READ_WRITE_TOKEN` configurado para produção (fallback local automático em dev/test)

## Tarefas

- [ ] T-01, Implementar armazenamento e validação de imagem (`object-storage.ts`, `image-validation.ts`)
  - Origem no legado: `src/lib/storage/object-storage.ts:1-274`, `src/lib/storage/image-validation.ts`
  - Critério de pronto: Detecta JPG/PNG/WebP por magic bytes, bloqueia > 5 MB e URLs privadas (anti-SSRF)
  - Confiança: 🟢

- [ ] T-02, Implementar `ProductService` com geração cartesiana de variações, unicidade de SKU e soft-delete
  - Origem no legado: `src/modules/management/product.service.ts:25-342`
  - Critério de pronto: Impede colisão de SKU pai/variante e exige `confirmUnlink` se houver anúncios ligados
  - Confiança: 🟢

- [ ] T-03, Implementar `ProductImportService` (`generateTemplate`, `previewImport`, `confirmImport`)
  - Origem no legado: `src/modules/management/product-import.service.ts:17-659`
  - Critério de pronto: Lê `.xlsx`/`.csv`, valida `sku_pai`, sanitiza fórmulas e aplica importação transacional
  - Confiança: 🟢

- [ ] T-04, Expor Route Handlers `/api/management/products/**`, `/api/management/uploads/image` e tela `/gerenciamento/produtos`
  - Origem no legado: `src/app/api/management/products/**`, `src/app/gerenciamento/produtos/page.tsx`
  - Critério de pronto: CRUD, upload e importação funcionando via UI e API autenticada
  - Confiança: 🟢

## Tarefas de Teste
- [ ] TT-01, Criação/edição de produto com eixos gerando variações e rejeição 409 em SKU duplicado
- [ ] TT-02, Soft-delete exigindo `confirmUnlink=true` quando vinculado a anúncios
- [ ] TT-03, Preview e confirmação de planilha `.csv`/`.xlsx` com validação de `sku_pai` e política de duplicidade
- [ ] TT-04, Validação de magic bytes no upload de imagens

## Ordem Sugerida
1. T-01 prepara storage e validação de mídia.
2. T-02 e T-03 entregam domínio de produtos e importação.
3. T-04 expõe APIs e interface de gestão.

## Lacunas Pendentes (🔴)
- Nenhuma lacuna funcional crítica; apenas otimização de importação para arquivos muito volumosos em segundo plano (🟡).
