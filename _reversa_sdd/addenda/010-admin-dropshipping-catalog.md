# Adendo de Entrega: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22T16:15:04-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-22.

## Resumo da entrega

Foi entregue a área **Produtos do Dropshipping** (`/admin/dropshipping`) dentro do painel **Administrador** do **milhaum**, organizada em três abas: **Catálogo** (listagem paginada com busca, filtros de status e disponibilidade, cadastro e edição com galeria unificada de até `8` imagens e upload validado JPG/PNG/WebP `<= 5 MB`, reconciliação de variações preservando IDs, toggle rápido `Ativo`/`Inativo` e exclusão física bloqueada com HTTP `409` quando houver pedidos, anúncios ou favoritos vinculados), **Importar planilha** (download de modelo `.xlsx`/`.csv`, upload até `5 MB`, neutralização de Formula Injection, pré-visualização `CREATE`/`UPDATE`/`ERROR` e confirmação transacional idempotente) e **Cadastrar fornecedor** (CRUD de fornecedores/marcas e chaves PIX na tabela existente `supplier_brand_pix_keys`, reutilizando `normalizeBrandKey` do módulo de Vendas e mascarando `pixKey` nos logs de auditoria). Também foram adicionados 10 Route Handlers em `/api/admin/dropshipping/**`, o sublink exclusivo **Produtos do Dropshipping** em `AppShell.tsx` e a ativação do card em `/admin`. Nenhuma migração SQL foi necessária. Todas as **20 ações** previstas em `actions.md` foram concluídas, com `typecheck` limpo, `33/33` arquivos (`112/112` testes) verdes e `next build` aprovado.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#1-stack-tecnológica-e-topologia` | `componente-novo` | Módulo `src/modules/admin/` passou a incluir `dropshippingService`, `dropshippingImportService`, `supplierPixService` e `PrismaAdminDropshippingRepository`. |
| `_reversa_sdd/domain.md` | `#3-regras-de-negócio-principais` | `regra-nova` | `RN-DRP-02` e `RN-MGT-04` passaram a valer também no catálogo administrativo de Dropshipping, acrescidas de exclusão física bloqueada se houver qualquer pedido, anúncio ou favorito vinculado (`RN-06`). |
| `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md` | `#resumo-da-entrega` | `regra-alterada` | A tabela `supplier_brand_pix_keys` passou a ser gerenciada pela aba **Cadastrar fornecedor** em `/admin/dropshipping` (`RN-08`), com mascaramento da chave PIX nos logs de auditoria. |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | Adicionados 10 Route Handlers REST em `/api/admin/dropshipping/**` (produtos CRUD/active, upload de imagem, importação template/preview/confirm e fornecedores PIX). |
| `_reversa_sdd/inventory.md` | `#4-pontos-de-entrada-e-configurações` | `componente-novo` | Adicionada página `/admin/dropshipping` com abas, modal de produto/galeria/variações e sublink exclusivo no grupo **Administrador** de `AppShell.tsx`. |

## Regras sob vigilância

- `W001`, `W002`, `W003` — detalhes completos em `_reversa_forward/010-admin-dropshipping-catalog/regression-watch.md`.

## Fontes

- `_reversa_forward/010-admin-dropshipping-catalog/legacy-impact.md`
- `_reversa_forward/010-admin-dropshipping-catalog/regression-watch.md`
- `_reversa_forward/010-admin-dropshipping-catalog/requirements.md`
- `_reversa_forward/010-admin-dropshipping-catalog/progress.jsonl`