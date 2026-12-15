# Investigation: Gerenciamento de Produtos Próprios e Anúncios

> Identificador: `003-product-listing-management`
> Data: `2026-12-15`
> Fontes consultadas: código-fonte atual de `milhaum` (`src/modules/auth/*`, `src/modules/marketplaces/*`, `prisma/schema.prisma`, `src/app/gerenciamento/*`, `package.json`, `.reversa/reversa-config.json`), `_reversa_sdd/sdd/product-listing-management.md` e `_reversa_sdd/addenda/*.md`.

## 1. Análise do código atual

1. **Rotas já criadas no `AppShell` (atualização `2026-12-15`):**
   - `src/app/gerenciamento/produtos/page.tsx` e `src/app/gerenciamento/anuncios/page.tsx` já existem autenticadas via `requireShellSession()` e renderizam `ModulePlaceholder`.
   - `src/components/auth/AppShell.tsx` já exibe o grupo expansível `Gerenciamento` com filhos `Produtos` (`/gerenciamento/produtos`) e `Anúncios` (`/gerenciamento/anuncios`).
2. **Infraestrutura compartilhada reutilizável:**
   - Autenticação e sessão: `requireApiSession()` (`src/lib/auth/require-session.ts`) e `requireShellSession()` (`src/lib/auth/load-shell-context.ts`).
   - Padronização de erros HTTP: `AppError` e `toErrorResponse` (`src/lib/http/error-response.ts`).
   - Banco de dados e LGPD: `getPrismaClient()` e `anonymizeIp()` (`src/lib/db/prisma.ts`).
   - Ambiente: `getEnv()` com validação Zod (`src/lib/env.ts`).
   - Política de escrita: `.reversa/reversa-config.json` já libera `src/**`, `prisma/**`, `public/**`, `tests/**`, `package.json`, `package-lock.json`, `.env.example`, `next.config.*` — nenhum glob extra precisa ser pedido ao usuário.
3. **Dependências existentes vs. necessárias:**
   - `package.json` possui `next@^15.5.4`, `react@^19.1.1`, `@prisma/client@^6.16.2`, `zod@^3.25.76`, `vitest@^3.2.4`.
   - Para parsing e geração confiável de `.xlsx` (e compatibilidade com planilhas geradas no Excel/LibreOffice/Google Sheets), é necessário instalar `exceljs` (evitando pacotes `xlsx` 0.18.x com vulnerabilidades conhecidas sem correção no registro público).

## 2. Alternativas avaliadas

### 2.1 Parsing e geração de planilhas (`.xlsx` e `.csv`)
- **Alternativa A (`exceljs` para `.xlsx` + parser/writer CSV próprio em TypeScript):**
  - Prós: `exceljs` lê e gera buffers `.xlsx` nativamente em Node.js com estilos de cabeçalho, tipos de células e bom desempenho para milhares de linhas; CSV próprio garante controle total de delimitadores (`,` ou `;` comum no Excel PT-BR), BOM UTF-8 e sanitização anti-formula injection.
  - Contras: adiciona 1 dependência de produção (`exceljs`).
- **Alternativa B (`xlsx` SheetJS):**
  - Descartada devido a advisories de segurança na versão `0.18.5` disponível no npm.
- **Decisão:** Alternativa A (`exceljs` + CSV nativo).

### 2.2 Object Storage para imagens de Produto (`5b`)
- **Alternativa A (Interface `ObjectStorageProvider` + Vercel Blob REST API em produção + fallback `public/uploads/products/` apenas em `development`):**
  - Prós: zero dependência de SDK pesado usando `fetch` nativo na Vercel Blob REST API (`PUT https://blob.vercel-storage.com/...`), funciona imediatamente no target de hospedagem Vercel (`handoff.md`) ao configurar `BLOB_READ_WRITE_TOKEN`, e permite testar upload localmente no dev server sem credencial externa.
  - Contras: em produção sem `BLOB_READ_WRITE_TOKEN`, upload direto falha fechado orientando o usuário a usar URL externa ou configurar o token.
- **Alternativa B (Instalar `@aws-sdk/client-s3` completo):**
  - Descartada no MVP por exigir múltiplos buckets/IAM/CORS além do necessário quando o projeto já usa Vercel.
- **Decisão:** Alternativa A.

### 2.3 Modelagem da relação `Anúncios` <-> `Produtos Próprios` e `Produtos Dropshipping`
- **Alternativa A (Colunas `own_product_ids UUID[]` e `dropshipping_product_ids UUID[]` em `catalog_listings` + tabela relacional `catalog_listing_items`):**
  - Prós: espelha exatamente o requisito conceitual do usuário (tabela `Anúncios` com as duas listas), permite integridade referencial para `InternalProduct` e consultas reversas eficientes (`WHERE internal_product_id = ...`), além de já suportar `quantity` por item caso um kit tenha mais de 1 unidade de um mesmo produto.
- **Alternativa B (Apenas JSONB ou arrays sem tabela relacional):**
  - Descartada por dificultar validação de integridade referencial e contagem de vínculos ao excluir um produto.
- **Decisão:** Alternativa A.

## 3. Padrões de segurança aplicáveis

- **Magic bytes em upload de imagem:** verificar assinatura binária real do arquivo (`FF D8 FF` JPEG, `89 50 4E 47 0D 0A 1A 0A` PNG, `RIFF....WEBP` WebP) antes de enviar ao storage; nunca confiar apenas em `file.type` ou extensão do nome.
- **Validação de URL externa:** aceitar apenas `http:` ou `https:`, bloquear endereços IP privados/loopback (`localhost`, `127.0.0.1`, `169.254.169.254`, `10.*`, `192.168.*`, `172.16-31.*`) e rejeitar `javascript:` / `data:`.
- **Anti-Formula Injection em CSV/XLSX:** na importação, neutralizar prefixos `=`, `+`, `-`, `@`, `\t`, `\r` em campos de texto (`title`, `brand`, `internalSku`, `ncm`) e rejeitar custos negativos; na exportação do modelo `.csv`, nunca emitir células que iniciem com caracteres de fórmula sem proteção.
- **Isolamento de tenant (`userId`):** toda leitura, edição, exclusão e listagem valida `existing.userId === session.user.id`, retornando `404` quando inexistente ou pertencente a outro usuário.