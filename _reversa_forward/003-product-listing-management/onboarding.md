# Onboarding de Teste Manual: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`

## 1. Pré-requisitos

1. Banco PostgreSQL ativo e variável `DATABASE_URL` configurada em `.env`.
2. *(Opcional para produção / Blob real)* Configurar `BLOB_READ_WRITE_TOKEN` em `.env`; em desenvolvimento local sem a variável, o upload salva automaticamente em `public/uploads/products/`.
3. Instalar dependências e aplicar a migração:
   ```powershell
   npm.cmd install
   npx.cmd prisma migrate deploy
   ```
4. Subir o servidor de desenvolvimento:
   ```powershell
   npm.cmd run dev
   ```
5. Autenticar no `milhaum` em `/login` (ou `/cadastro`).

## 2. Roteiro de Verificação Passo a Passo

### Etapa 1 — Produtos (`/gerenciamento/produtos`)
1. No menu lateral, acesse **Gerenciamento > Produtos** (`/gerenciamento/produtos`).
2. Verifique o estado vazio inicial (sem colunas ou vínculos de marketplaces).
3. Clique em **+ Novo Produto**:
   - Preencha `SKU Interno` (`CAM-001`), `Título` (`Camiseta Básica Preta`) e `Preço de Custo` (`25.00`).
   - Opcionalmente teste o upload de uma imagem JPG/PNG/WebP até 5 MB (ou informe URL externa) e preencha `Marca`, `NCM`, `Peso` e `Dimensões`.
   - Salve e confirme que o produto aparece na listagem paginada.
4. Tente criar outro produto com o mesmo `SKU Interno` (`CAM-001`) e confirme que o sistema bloqueia com erro claro.
5. Clique em **+ Importar por planilha**:
   - Baixe o modelo `.xlsx` ou `.csv`.
   - Envie uma planilha com 1 produto novo, 1 com `SKU Interno` `CAM-001` e 1 linha com preço negativo; confirme o relatório linha a linha, corrija a linha inválida e teste escolher **"Atualizar produtos existentes"** ou **"Ignorar SKUs duplicados"** antes de confirmar.

### Etapa 2 — Anúncios (`/gerenciamento/anuncios`)
1. Acesse **Gerenciamento > Anúncios** (`/gerenciamento/anuncios`).
2. Clique em **+ Novo Anúncio**:
   - Verifique que o seletor de **Produtos Próprios** lista `CAM-001` e que a seção de **Dropshipping** exibe o estado preparado ("Em breve / disponível após módulo Dropshipping").
   - Selecione **1 único produto** (`CAM-001`) e confirme que `Marca`, `NCM`, `Peso` e `Dimensões` são herdados automaticamente do produto (e podem ser ajustados).
   - Adicione um **2º produto** ao mesmo anúncio e confirme que o sistema libera os campos técnicos do anúncio para preenchimento manual e soma os custos dos itens.
   - Informe `Preço de Venda` e `Estoque` e salve.
3. Na listagem de Anúncios, confira que o anúncio nasceu como **Não conectado**, acione o botão mockup **Conectar** para alternar para **Conectado** e verifique que nenhuma chamada externa é disparada aos marketplaces e não há opção de importar anúncios externos.

## 3. Verificação Automatizada Executada

- `npx.cmd prisma migrate deploy` + `npx.cmd prisma migrate status` — migração `0003_product_listing_management` aplicada com sucesso no PostgreSQL Neon (`neondb`), schema atualizado.
- `npm.cmd run typecheck` — **0 erros** (`tsc --noEmit`).
- `npm.cmd test` — **15 arquivos, 47 testes passando** (`vitest run`).
- `npm.cmd run build` — **build de produção compilado com sucesso** (`next build`, 40 rotas exibidas na saída de build).