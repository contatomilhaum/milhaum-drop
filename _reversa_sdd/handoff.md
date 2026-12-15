# Handoff de Sessão — Projeto milhaum

> Passagem de serviço consolidada em 2026-12-14T15:07:00-03:00 para retomada em sessão futura.

---

## 1. Estado Atual do Projeto

- **Workspace:** `c:\Users\hstrg\projetos\milhaum`
- **Pipeline `/reversa-new` (modo `guiado`):** **Concluído** (`stage: "done"`, `completed_stages: ["ideator", "researcher", "drafter", "spec-sdd"]` em `.reversa/state.json`).
- **Organização das specs:** `granularity = "use-case"`, `layout = "feature-folder"` persistido em `.reversa/config.toml`.
- **Feature `001-user-authentication`:** **Concluída e convergida** (`current-stage: "done"` em `.reversa/active-requirements.json`, 33/33 ações `[X]` em `_reversa_forward/001-user-authentication/actions.md` e adendo vigente em `_reversa_sdd/addenda/001-user-authentication.md`).
- **Banco de dados e testes locais:** Migração `0001_init_user_authentication` aplicada com sucesso no PostgreSQL **Neon** (`neondb`) via `.env` local (`npx.cmd prisma migrate status` confirmando schema atualizado); fluxos locais — incluindo **Google OAuth**, cadastro/login, trava `CompletarPerfil` e perfil — testados e validados pelo usuário (`npm.cmd run dev`).
- **Política de edição (`.reversa/reversa-config.json`):** `allowLegacyEdits: true` com `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`.
- **Próximo item do MVP:** `marketplace-connections` (via `/reversa-forward`).

---

## 2. Decisões Consolidadas

1. **Formato e Arquitetura do Produto:** Aplicação **Web Responsiva + PWA** (`src/app/manifest.ts`, `public/sw.js` sem cache de `/api/*`), construída em **Next.js 15 (App Router) + TypeScript + Tailwind CSS**, **PostgreSQL (Neon) + Prisma ORM (`prisma@^6`)**, **Resend API** (e-mail transacional) e **Vitest + Zod**, com alvo de hospedagem **Vercel**.
   - **Separação em camadas:** `src/app/` (UI e Route Handlers finos) → `src/modules/<domínio>/` (serviços de domínio puros e validadores) → `src/lib/db/` (repositórios Prisma), permitindo evolução incremental pós-MVP (workers/filas ou extração de API) sem reescrita.
2. **Persona e Meta:** **Arthur — Novo empreendedor digital** (outro emprego principal, nível iniciante a intermediário, opera à noite/fins de semana e consulta fechamento no celular durante o dia). Meta de negócio: **20 usuários pagantes em 3 meses**.
3. **Decisões fechadas em `001-user-authentication` (`/reversa-clarify` + `/reversa-plan`):**
   - **Regime de acesso pós-cadastro (`RF-09`):** Usuário inicia em **modo demonstração** (`accessTier = DEMO`), podendo navegar pelo painel, mas ações operacionais (conectar lojas, publicar anúncios, operar pedidos) exigem assinatura `ACTIVE`.
   - **Trava `CompletarPerfil` (`RF-05`, `RF-06`):** Campos obrigatórios completos — **CPF** (11 dígitos, módulo 11 e único), **Telefone**, **Data de nascimento** e **Endereço completo com CEP** (`addressComplement` opcional).
   - **Sessão e Segurança (`RF-03`, `RF-04`):** Cookie `HttpOnly; SameSite=Lax` com token opaco (hash SHA-256 na tabela `sessions`), **validade deslizante de 30 dias**, bloqueio de força bruta (5 falhas em 15 min → bloqueio de 15 min), recuperação por link de 30 min com cota de **3 envios/60 min e cooldown de 60 s**, e anonimização de IP (`AuthAuditLog`).
   - **Contas Google-only (`RN-03`, `RF-04`):** Não possuem nem permitem criar senha local; solicitação de recuperação exibe mensagem neutra na tela e envia orientação por e-mail para entrar via "Continuar com Google".
4. **Escopo restante do MVP (componentes 2 a 6):**
   - `marketplace-connections`: Conexão via API/OAuth **no nível de conta/loja do usuário**, suportando múltiplas contas para **Mercado Livre**, **Shopee** e **TikTok Shop**.
   - `product-listing-management` (Módulo Gerenciamento): Cadastro manual e importação via planilha de produtos próprios, associação/desassociação de anúncios existentes e publicação integrada em 1 clique.
   - `dropshipping-catalog` (Módulo Dropshipping): Baseado no `handoff.md` de referência (`c:\Users\hstrg\.gemini\antigravity\brain\68bf8a5d-61ab-4a3d-ac84-09837780a605\milhaum_lite\handoff.md`), com catálogo de fabricantes, lista "Meus Anúncios", tabela expansível de variações/estoque por SKU, trava de perfil (`CompletarPerfilModal` já pronta), criação de pedido ao fabricante e envio para marketplaces.
   - `sales-abc-orders` (Módulo Vendas): Listagem multicanal de pedidos, detalhamento financeiro item a item, `+ Adicionar custo eventual` e **Curva ABC** (A, B, C, Z).
   - `analytics-dashboard` (Módulo Analítico): Dashboard (4 KPIs, botão de privacidade/olho e gráfico "Resumo de Receitas"), Desempenho por Anúncio (30/60/90/120 dias), Produtos Internos analíticos (com exportação) e Resumo comparativo mensal por marketplace.
5. **Não-objetivos (Fora do MVP):** Módulo Financeiro completo (contas a pagar/receber), Módulo de Ads/MPA, Emissor de NF-e, Amazon e outros canais fora de Mercado Livre/Shopee/TikTok Shop, e apps nativos nas lojas.
6. **Arquitetura de Navegação e Menu Lateral (`AppShell`, atualizada em 2026-12-15):**
   - **Painel** (`/`)
   - **Vendas** (`/vendas`) — listagem de todas as vendas com filtros
     - **Curva ABC** (`/vendas/curva-abc`) — subcategoria de Vendas
   - **Analítico** (`/analitico`)
   - **Gerenciamento** (categoria pai)
     - **Produtos** (`/gerenciamento/produtos`) — subcategoria de Gerenciamento
     - **Anúncios** (`/gerenciamento/anuncios`) — subcategoria de Gerenciamento
   - **Dropshipping** (`/dropshipping`)
   - **Configurações** (categoria pai)
     - **Meu Perfil** (`/perfil`) — subcategoria de Configurações
     - **Integrações** (`/configuracoes/integracoes`, com redirecionamento de compatibilidade a partir de `/configuracoes/marketplaces`) — subcategoria de Configurações (antiga "Marketplaces")

---

## 3. Artefatos Produzidos e Validados

### 3.1 Extração e Adendos (`_reversa_sdd/`)
| Artefato | Descrição | Status / Score |
|---|---|---|
| `_reversa_sdd/newproject-brief.md` | Brief inicial + síntese das 9 telas Gestor Seller + `handoff.md` | Concluído |
| `_reversa_sdd/ideation.md` | Brainstorm (problema, valor, alternativas, público, métrica, premissas) | Concluído |
| `_reversa_sdd/personas.md` | Persona `Arthur - Novo empreendedor digital` + jornada de 7 passos | Concluído |
| `_reversa_sdd/prd.md` | PRD completo (9 seções + pendências de cobertura) | Concluído |
| `_reversa_sdd/sdd/user-authentication.md` | Spec de autenticação, Google OAuth e trava tardia de perfil | 100.0/100 ⭐ (Implementada) |
| `_reversa_sdd/sdd/marketplace-connections.md` | Spec de conexões OAuth por conta (ML, Shopee, TikTok Shop) | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/product-listing-management.md` | Spec do módulo Gerenciamento (produtos próprios e anúncios) | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/dropshipping-catalog.md` | Spec do módulo Dropshipping (catálogo, variações, trava CPF, pedido) | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/sales-abc-orders.md` | Spec do módulo Vendas e Curva ABC | 100.0/100 ⭐ |
| `_reversa_sdd/sdd/analytics-dashboard.md` | Spec do módulo Analítico e Dashboard | 100.0/100 ⭐ |
| `_reversa_sdd/addenda/001-user-authentication.md` | Adendo vigente da entrega `001-user-authentication` (`/reversa-sync`) | Vigente desde 2026-12-14 |

### 3.2 Feature `001-user-authentication` (`_reversa_forward/` e código-fonte)
- **Planejamento e rastreio:** `requirements.md`, `roadmap.md`, `investigation.md`, `data-delta.md`, `onboarding.md`, `interfaces/auth-http-api.md`, `interfaces/google-oauth-and-email.md`, `actions.md` (33/33 `[X]`), `progress.jsonl` (33 registros), `legacy-impact.md`, `regression-watch.md` (observações `W001`–`W007`).
- **Código implementado:** `src/modules/auth/*`, `src/lib/*`, `src/app/api/auth/*`, `src/app/api/profile/*`, `src/app/(auth)/*`, `src/app/page.tsx`, `src/app/perfil/page.tsx`, `src/app/manifest.ts`, `src/components/auth/*`, `src/components/pwa/*`, `prisma/schema.prisma`, `prisma/migrations/0001_init_user_authentication/migration.sql` e `tests/*`.
- **Verificações executadas:** `npm.cmd run typecheck` (0 erros), `npm.cmd test` (5 arquivos, 14 testes passando com `InMemoryAuthRepository`), `npm.cmd run build` (19 rotas compiladas) e `npx.cmd prisma migrate deploy` no Neon (`neondb`).

---

## 4. Pendências em Aberto para Resolver nas Próximas Features

1. **Catálogo de Dropshipping (`dropshipping-catalog`):** Definir se os produtos/estoques dos fabricantes serão mantidos em base própria no `milhaum` ou sincronizados de fonte externa (ex.: Wix `StoreCatalog` do handoff anterior) e como ocorre a notificação do pedido ao fabricante (registro interno + WhatsApp ou webhook/e-mail).
2. **Regras de negócio dos canais (`marketplace-connections`, `product-listing-management`, `sales-abc-orders`):** Status de aprovação das chaves OAuth de desenvolvedor (Mercado Livre, Shopee, TikTok Shop), estratégia de preenchimento de atributos obrigatórios na publicação em 1 clique, regra de upsert em importação por planilha, regra de alíquota de imposto e limiares da Curva ABC.
3. **Configurações de Produção (Vercel + Neon + OAuth/E-mail):**
   - Configurar credenciais de produção na Vercel (`DATABASE_URL` pooled + considerar `directUrl` no `prisma/schema.prisma`, `SESSION_SECRET`, `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`).
   - No Google Cloud Console: adicionar a URI de redirecionamento de produção (`https://<dominio-vercel>/api/auth/google/callback`) e publicar a tela de permissão OAuth (*In production*) quando abrir para clientes além dos usuários de teste.
   - Opcional: se desejar configurar Neon CLI / MCP futuramente, concluir o fluxo de `neon login` e `neon init` (não concluído nesta sessão porque a migração foi validada diretamente via `.env` + Prisma).

---

## 5. Como Retomar na Próxima Sessão

1. Leia `.reversa/state.json`, `.reversa/active-requirements.json`, `_reversa_sdd/addenda/001-user-authentication.md` e `_reversa_sdd/sdd/marketplace-connections.md`.
2. Execute `/reversa-forward` (ou `/reversa-requirements marketplace-connections`). Ordem restante do MVP:
   1. `user-authentication` *(concluída e convergida)*
   2. `marketplace-connections` *(próxima)*
   3. `product-listing-management`
   4. `dropshipping-catalog`
   5. `sales-abc-orders`
   6. `analytics-dashboard`
   *(Opcional: use `/reversa-forward-autonomous` se quiser encadear o ciclo forward sem paradas).*
3. **Dica de ambiente Windows:** no PowerShell, utilize `npm.cmd` e `npx.cmd` (a política de execução bloqueia `npm.ps1`).
4. **Política de escrita (`.reversa/reversa-config.json`):** caso futuras features precisem de novos caminhos fora dos globs atuais (ex.: `middleware.ts` na raiz), lembre de liberar em `allowedPaths` antes do `/reversa-coding`.
