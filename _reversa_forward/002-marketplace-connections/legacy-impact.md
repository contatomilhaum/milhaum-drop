# Legacy Impact: Conexões de Marketplaces (Contas e OAuth)

> Feature greenfield, sem legado pré-existente. Âncora: `prd.md` + specs SDD.
>
> - **Identificador:** `002-marketplace-connections`
> - **Data:** `2026-12-14`
> - **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` | `allowedPaths`: `["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Mapeamento de arquivos criados e atualizados

| Arquivo afetado | Componente (`_reversa_sdd/sdd/`) | Tipo | Severidade | Justificativa |
|---|---|---|---|---|
| `.env.example`, `src/lib/env.ts`, `src/lib/crypto/tokens.ts` | `marketplace-connections` (`#7-requisitos-não-funcionais`, `#13-plano-de-rollout`) | `componente-novo` | HIGH | Variáveis de feature flags, credenciais de parceiros dos 3 canais e criptografia autenticada AES-256-GCM de tokens OAuth. |
| `prisma/schema.prisma`, `prisma/migrations/0002_marketplace_connections/migration.sql` | `marketplace-connections` (`#9-modelo-de-dados`) | `componente-novo` | HIGH | Enums e tabelas `marketplace_connections` (com índice parcial único anti-duplicidade `RN-06`), `marketplace_oauth_states` e `marketplace_audit_logs`. |
| `src/modules/marketplaces/*` (`types.ts`, `http-resilience.ts`, `adapters/*`, `prisma-marketplace.repository.ts`, `audit.service.ts`, `token-manager.service.ts`, `oauth.service.ts`, `connection.service.ts`, `index.ts`) | `marketplace-connections` (`#6-requisitos-funcionais`, `#10-integrações-e-dependências`, `#11-edge-cases-e-tratamento-de-erros`) | `componente-novo` | HIGH | Camada de domínio isolada com adaptadores ML/Shopee/TikTok, proteção `DEMO` vs `ACTIVE`, *single-flight* no refresh, transição `REAUTH_REQUIRED`, desconexão preservando histórico e gancho `MarketplaceSyncHook`. |
| `src/app/api/marketplaces/*` (`route.ts`, `[channel]/connect/route.ts`, `[channel]/callback/route.ts`, `connections/[id]/route.ts`, `connections/[id]/disconnect/route.ts`, `connections/[id]/refresh/route.ts`) | `marketplace-connections` (`#61-requisitos-principais`) | `componente-novo` | HIGH | Route Handlers autenticados por cookie `HttpOnly` com validação de propriedade, `state` de uso único (10 min) e respostas sanitizadas. |
| `src/app/configuracoes/marketplaces/page.tsx`, `src/components/marketplaces/*` (`MarketplaceSettingsClient.tsx`, `MarketplaceFilterBar.tsx`), `src/components/auth/AppShell.tsx`, `src/components/auth/DashboardHomeClient.tsx`, `src/app/page.tsx`, `src/app/perfil/page.tsx` | `marketplace-connections` (`#8-design-e-interface`) | `componente-novo` | MEDIUM | Tela responsiva `/configuracoes/marketplaces` (360–1440 px), seletor global reutilizável `MarketplaceFilterBar`, link de navegação, atalho no painel e banner global de alerta `REAUTH_REQUIRED`. |
| `tests/helpers/in-memory-marketplace-repository.ts`, `tests/unit/marketplace-*.test.ts`, `tests/integration/marketplaces-api.test.ts` | `marketplace-connections` (`#6-requisitos-funcionais`, `#11-edge-cases`) | `componente-novo` | LOW | Cobertura automatizada de criptografia, assinaturas HMAC-SHA256, resiliência HTTP, fluxo OAuth, unicidade `RN-06`, *single-flight* e sanitização. |

## 2. Diff conceitual por componente

- **`marketplace-connections` (`_reversa_sdd/sdd/marketplace-connections.md`):** Segundo módulo implementado no projeto greenfield **milhaum**, acoplado à trava `DEMO` vs. `ACTIVE` entregue em `001-user-authentication`. Introduz autorização OAuth oficial no nível de conta/loja para Mercado Livre, Shopee e TikTok Shop sem modo simulado na UI, armazenamento cifrado AES-256-GCM de tokens, unicidade global entre usuários para lojas ativas (`RN-06`), renovação automática com deduplicação concorrente, desconexão sem perda histórica e ponto de extensão `MarketplaceSyncHook` pronto para os módulos futuros de Gerenciamento e Vendas.

## 3. Preservadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente extraídas em `_reversa_sdd/domain.md`.

## 4. Modificadas

> Vazio — feature greenfield sem código ou regras de legado pré-existente modificadas.
