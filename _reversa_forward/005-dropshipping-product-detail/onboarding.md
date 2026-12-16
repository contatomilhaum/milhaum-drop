# Onboarding de Validação: Página Individual de Produto (`005-dropshipping-product-detail`)

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`

## 1. Pré-requisitos

1. Aplicar todas as migrações até `0007_dropshipping_unified_gallery`:
   ```powershell
   npx.cmd prisma migrate deploy
   npx.cmd prisma migrate status
   ```
2. Iniciar a aplicação:
   ```powershell
   npm.cmd run dev
   ```

## 2. Roteiro de verificação manual passo a passo

### Passo 1: Acesso pela listagem de Dropshipping (`RF-01`)
1. Faça login e acesse `/dropshipping`.
2. Em qualquer card (tanto em **Catálogo de Fabricantes** quanto em **Meus Favoritos**), clique na **imagem**, no **título** ou no link **"Ver detalhes"**.
3. Confirme que a página `/dropshipping/[id]` abre na **mesma aba** e exibe no topo o botão **"Voltar para Catálogo"**.

### Passo 2: Carrossel de imagens e download em tamanho original (`RF-02`, `RF-05`)
1. Na página `/dropshipping/[id]`, navegue entre as imagens usando as setas **Anterior / Próxima** e clicando diretamente nas **miniaturas**.
2. Clique no botão **Baixar imagem** (e, quando houver múltiplas imagens, **Baixar todas**) e confirme o download em tamanho original para o computador/dispositivo.

### Passo 3: Descrição completa, ficha técnica, variações e ações (`RF-03`, `RF-04`, `RF-05`)
1. Confirme a exibição integral do título, fabricante, `SKU` base, preço de custo, estoque agregado, descrição completa e ficha técnica (`Marca`, `NCM`, `Peso (kg)`, `Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)`).
2. Na grade de variações, confirme que não há imagem exclusiva por variação e que eventuais variações sem saldo mostram **"Esgotado"** em vermelho.
3. Clique no botão de **coração** e valide a alternância direta (sem modal) entre preenchido e contorno vazio com feedback visual imediato; clique em **"Voltar para Catálogo"** e confirme que o card reflete o estado atualizado.
4. Clique em **"Adicionar aos anúncios"** e confirme o redirecionamento para `/gerenciamento/anuncios?dropshippingProductId=...` com o modal já aberto e preenchido.

### Passo 4: Produto inexistente ou inválido (`RF-06`)
1. Acesse `/dropshipping/id-invalido` ou `/dropshipping/00000000-0000-0000-0000-000000000000`.
2. Confirme a exibição da tela amigável de produto não encontrado com o botão **"Voltar para Catálogo"**.

## 3. Verificação automatizada

```powershell
npm.cmd run typecheck; if ($LASTEXITCODE -eq 0) { npm.cmd test }; if ($LASTEXITCODE -eq 0) { npm.cmd run build }
```

### Resultados consolidados (2026-12-16)
- `npx.cmd prisma migrate deploy` e `npx.cmd prisma migrate status`: migração `0007_dropshipping_unified_gallery` aplicada com sucesso no PostgreSQL Neon (`Database schema is up to date!`).
- `npm.cmd run typecheck`: aprovado com `0` erros.
- `npm.cmd test`: **18 arquivos, 56 testes aprovados**.
- `npm.cmd run build`: compilação completa de produção Next.js 15 (`✓ Compiled successfully`, incluindo `/dropshipping/[id]` e `/api/dropshipping/products/[id]`).
