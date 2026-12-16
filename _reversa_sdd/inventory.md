# Inventário do Sistema — milhaum

> Gerado por **reversa-scout** em `2026-12-16`
> Raiz analisada: `c:\Users\hstrg\projetos\milhaum` (excluindo `node_modules`, `.git`, `.reversa`, `_reversa_sdd`, `_reversa_forward`, `.next`, `.agents`, `.claude`)

## 1. Resumo da Superfície

- **Total de arquivos de código/configuração do projeto:** `174`
- **Linguagem principal:** TypeScript (`102` `.ts` + `35` `.tsx` = `137` arquivos)
- **Framework principal:** Next.js `15.5.4` (App Router) + React `19.1.1` + Tailwind CSS `4.1.13`
- **ORM / Banco de dados:** Prisma `6.16.2` com PostgreSQL (Neon), `7` migrações versionadas (`0001` a `0007`)
- **Testes automatizados:** Vitest `3.2.4` (`18` arquivos `*.test.ts` em `tests/`)
- **Módulos de domínio implementados (`src/modules/`):** `auth`, `marketplaces`, `management`, `dropshipping`
- **Rotas de módulo ainda em placeholder (`src/app/`):** `/vendas`, `/vendas/curva-abc`, `/analitico`

## 2. Distribuição por Extensão

| Extensão | Quantidade | Observação |
|---|---|---|
| `.ts` | 102 | Domínio, repositórios, Route Handlers, validadores e testes |
| `.tsx` | 35 | Páginas App Router e Client Components |
| `.png` | 11 | Imagens de amostra em `public/uploads/dropshipping/samples/` |
| `.sql` | 7 | Migrações SQL em `prisma/migrations/0001..0007` |
| `.json` | 3 | `package.json`, `package-lock.json`, `tsconfig.json` |
| `.svg` | 2 | Ícones PWA (`public/icons/icon-192.svg`, `icon-512.svg`) |
| `.prisma` | 1 | `prisma/schema.prisma` |
| `.js` / `.mjs` / `.css` / `.toml` | 4 | `public/sw.js`, `postcss.config.mjs`, `src/app/globals.css`, `migration_lock.toml` |

## 3. Estrutura de Pastas Principal

```text
milhaum/
├── prisma/
│   ├── schema.prisma
│   └── migrations/ (0001 a 0007)
├── public/
│   ├── icons/ (icon-192.svg, icon-512.svg)
│   ├── uploads/dropshipping/samples/ (11 PNGs de amostra)
│   └── sw.js (Service Worker PWA)
├── src/
│   ├── app/
│   │   ├── (auth)/ (cadastro, login, recuperar-senha)
│   │   ├── analitico/ (placeholder)
│   │   ├── api/ (auth, dropshipping, management, marketplaces, profile)
│   │   ├── configuracoes/ (integracoes, marketplaces -> redirect)
│   │   ├── dropshipping/ (listagem + [id] detalhe individual)
│   │   ├── gerenciamento/ (produtos, anuncios)
│   │   ├── perfil/
│   │   ├── vendas/ (placeholder + curva-abc placeholder)
│   │   ├── layout.tsx, manifest.ts, page.tsx, globals.css
│   ├── components/ (auth, dropshipping, layout, management, marketplaces, pwa)
│   ├── lib/ (auth, crypto, db, email, http, storage)
│   └── modules/ (auth, dropshipping, management, marketplaces)
└── tests/
    ├── helpers/ (in-memory repositories)
    ├── integration/ (auth-api, dropshipping-api, management-api, marketplaces-api)
    └── unit/ (14 suítes unitárias)
```

## 4. Pontos de Entrada e Configurações

- **App Entry / Shell:** `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/manifest.ts`, `public/sw.js`
- **Páginas UI (`src/app/`):**
  - Autenticação & Perfil: `(auth)/login`, `(auth)/cadastro`, `(auth)/recuperar-senha`, `perfil`
  - Configurações: `configuracoes/integracoes`, `configuracoes/marketplaces`
  - Gerenciamento: `gerenciamento/produtos`, `gerenciamento/anuncios`
  - Dropshipping: `dropshipping`, `dropshipping/[id]`
  - Placeholders pendentes: `vendas`, `vendas/curva-abc`, `analitico`
- **APIs HTTP (`src/app/api/`):**
  - `api/auth/*` (`register`, `login`, `logout`, `session`, `forgot-password`, `reset-password`, `google`, `google/callback`)
  - `api/profile/*` (`route.ts`, `completeness`)
  - `api/marketplaces/*` (`route.ts`, `[channel]/connect`, `[channel]/callback`, `connections/[id]`, `disconnect`, `refresh`)
  - `api/management/*` (`products/*`, `products/import/*`, `uploads/image`, `listings/*`, `listings/[id]/connect`)
  - `api/dropshipping/*` (`catalog`, `my-listings`, `my-listings/[supplierProductId]`, `products/[id]`)
- **Configurações e Scripts (`package.json`):** `dev`, `build`, `postinstall`, `start`, `typecheck`, `test`, `test:watch`; `next.config.ts` (`poweredByHeader: false`), `tsconfig.json`, `vitest.config.ts`, `postcss.config.mjs`, `.env.example`.

## 5. Banco de Dados (Visão Superficial)

- **Schema:** `prisma/schema.prisma` (PostgreSQL)
- **Migrações em `prisma/migrations/`:**
  1. `0001_init_user_authentication`
  2. `0002_marketplace_connections`
  3. `0003_product_listing_management`
  4. `0004_product_variants_and_listing_gallery`
  5. `0005_listing_connection_status`
  6. `0006_dropshipping_catalog`
  7. `0007_dropshipping_unified_gallery`

## 6. Integrações Externas Detectadas

1. **PostgreSQL (Neon)** via Prisma Client (`DATABASE_URL`)
2. **Google OAuth 2.0 (PKCE)** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)
3. **Resend** para e-mail transacional de recuperação de senha (`RESEND_API_KEY`, `EMAIL_FROM`)
4. **Vercel Blob** para armazenamento de imagens (`BLOB_READ_WRITE_TOKEN`, com fallback local em dev)
5. **Marketplaces OAuth (Mercado Livre, Shopee, TikTok Shop)** com feature flags e tokens cifrados AES-256-GCM (`MARKETPLACE_ENCRYPTION_KEY`)
