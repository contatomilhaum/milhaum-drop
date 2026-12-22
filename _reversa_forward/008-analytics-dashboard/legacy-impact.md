# Legacy Impact: Módulo Analítico — Visão Geral e Relatórios de Desempenho

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`
> Cenário: `legado`
> Política de edição (`.reversa/reversa-config.json`): `allowLegacyEdits: true`; `allowedPaths: ["src/**", "prisma/**", "public/**", "tests/**", "package.json", "package-lock.json", "tsconfig.json", "next.config.*", "postcss.config.*", "tailwind.config.*", "vitest.config.*", ".env.example", ".gitignore", "next-env.d.ts"]`

## 1. Tabela de arquivos afetados

| Arquivo afetado | Componente (`_reversa_sdd/`) | Tipo | Severidade | Justificativa |
|-----------------|------------------------------|------|------------|---------------|
| `prisma/schema.prisma` | `architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | MEDIUM | Adiciona modelo `AnalyticsAuditLog`, relação em `User` e 4 índices analíticos compostos em `SalesOrder`/`SalesOrderItem`. |
| `prisma/migrations/0010_analytics_indexes_and_audit/migration.sql` | `architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | `delta-de-dados` | MEDIUM | Cria tabela `analytics_audit_logs` e índices compostos sem alterar colunas existentes. |
| `src/modules/analytics/types.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | LOW | Define contratos, DTOs, schemas Zod e interface `AnalyticsRepository`. |
| `src/modules/analytics/timezone.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | MEDIUM | Isola agrupamento temporal em `America/Sao_Paulo` (BRT) sem modificar `sales/calculations.ts`. |
| `src/modules/analytics/calculations.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | MEDIUM | Implementa agregações puras em centavos para as 4 visões e fechamento `100,00%` de `Represent. (%)`. |
| `src/modules/analytics/export.service.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | MEDIUM | Exportação `.xlsx`/`.csv` com proteção contra Formula Injection, limite de `5.000` linhas e timeout `15 s`. |
| `src/modules/analytics/prisma-analytics.repository.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | LOW | Consultas diretas filtradas por `userId` e gravação de auditoria em `analytics_audit_logs`. |
| `src/modules/analytics/analytics.service.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | LOW | Orquestração das 4 visões, série por produto e exportação auditada. |
| `src/modules/analytics/index.ts` | `architecture.md#1-stack-tecnológica-e-topologia` | `componente-novo` | LOW | Factory `createAnalyticsModule()` e re-exports públicos do módulo. |
| `src/app/api/analytics/overview/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | LOW | Novo endpoint autenticado `GET /api/analytics/overview`. |
| `src/app/api/analytics/financial-summary/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | LOW | Novo endpoint autenticado `GET /api/analytics/financial-summary`. |
| `src/app/api/analytics/listing-performance/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | LOW | Novo endpoint autenticado `GET /api/analytics/listing-performance`. |
| `src/app/api/analytics/product-performance/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | LOW | Novo endpoint autenticado `GET /api/analytics/product-performance`. |
| `src/app/api/analytics/product-performance/[productKey]/series/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | LOW | Novo endpoint autenticado para série diária de um produto. |
| `src/app/api/analytics/product-performance/export/route.ts` | `inventory.md#4-pontos-de-entrada-e-configurações` | `delta-de-contrato-externo` | MEDIUM | Novo endpoint autenticado de download `.xlsx`/`.csv` com auditoria. |
| `src/components/auth/AppShell.tsx` | `inventory.md#4-pontos-de-entrada-e-configurações` | `regra-alterada` | LOW | Expande o grupo `Analítico` com 4 sublinks: `Visão Geral`, `Resumo Financeiro`, `Desempenho por Anúncio` e `Desempenho por Produto`. |
| `src/components/analytics/*.tsx` | `architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | `componente-novo` | LOW | Componentes de KPI, gráfico SVG responsivo, modal de evolução, modo privacidade e telas interativas. |
| `src/app/analitico/layout.tsx` | `inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | LOW | Aplica `AnalyticsPrivacyProvider` compartilhado nas 4 subrotas analíticas. |
| `src/app/analitico/page.tsx` | `architecture.md#4-dívidas-técnicas-e-pontos-de-atenção` | `regra-alterada` | MEDIUM | Substitui `ModulePlaceholder` pela página **Visão Geral** (padrão `Últimos 7 dias`). |
| `src/app/analitico/resumo-financeiro/page.tsx` | `inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | LOW | Nova rota **Resumo Financeiro** (matriz 6 meses incluindo `Venda Manual`). |
| `src/app/analitico/desempenho-anuncios/page.tsx` | `inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | LOW | Nova rota **Desempenho por Anúncio** (`30/60/90/120` dias). |
| `src/app/analitico/desempenho-produtos/page.tsx` | `inventory.md#4-pontos-de-entrada-e-configurações` | `componente-novo` | LOW | Nova rota **Desempenho por Produto** com filtro de origem e exportação `.xlsx`/`.csv`. |
| `tests/helpers/in-memory-analytics-repository.ts` | `inventory.md#3-estrutura-de-pastas-principal` | `componente-novo` | LOW | Repositório em memória para testes isolados de `analytics`. |
| `tests/unit/analytics-calculations.test.ts` | `inventory.md#3-estrutura-de-pastas-principal` | `componente-novo` | LOW | Testa fuso BRT, exclusão de cancelados, margem negativa, `Represent. (%)` e janelas `30/60/90/120d`. |
| `tests/unit/analytics-export.test.ts` | `inventory.md#3-estrutura-de-pastas-principal` | `componente-novo` | LOW | Testa sanitização CSV, geração XLSX, limite de `5.000` linhas e timeout `15 s`. |
| `tests/integration/analytics-api.test.ts` | `inventory.md#3-estrutura-de-pastas-principal` | `componente-novo` | LOW | Testa HTTP `401`, isolamento por `userId`, filtros `MANUAL`/`OWN`/`DROPSHIPPING` e auditoria. |

## 2. Diff conceitual por componente

- **Módulo `analytics` (novo):** adicionado como o sexto módulo de domínio em `src/modules/analytics/`, reaproveitando `toCents`/`fromCents`/`computeMarginPct`/`classifyMarginBadge` de `sales` e `escapeFormulaCellForExport` de `management`, sem modificar nenhuma lógica interna desses módulos.
- **Persistência (`prisma/`):** criada a tabela `analytics_audit_logs` e 4 índices compostos para acelerar leituras agregadas em `sales_orders` e `sales_order_items`, mantendo compatibilidade retroativa com as migrações `0001`–`0009`.
- **Shell e UI (`src/components/auth/AppShell.tsx` + `src/app/analitico/**`):** a rota `/analitico` deixou de exibir `ModulePlaceholder` e passou a hospedar o fluxo completo de **Visão Geral**, acompanhada das três subrotas oficiais no menu lateral.
- **Contratos HTTP (`src/app/api/analytics/**`):** seis novos endpoints REST protegidos por `requireApiSession()` e padronizados com `toErrorResponse`.

## 3. Preservadas

- Todas as regras `🟢` de `_reversa_sdd/domain.md` para `auth` (`RN-AUTH-01`–`RN-AUTH-05`), `marketplaces` (`RN-MKT-01`–`RN-MKT-03`), `management` (`RN-MGT-01`–`RN-MGT-04`) e `dropshipping` (`RN-DRP-01`–`RN-DRP-03`) permanecem intactas.
- Todas as regras de cálculo financeiro em centavos, custos eventuais, Curva ABC, venda manual por variação e PIX ao fabricante entregues em `006` e `007` (incluindo `resolvePeriodRange` em UTC de `src/modules/sales/calculations.ts`) permanecem inalteradas.
- O isolamento por `userId` (`domain.md#4-modelo-de-acesso-matriz-simplificada`) permanece obrigatório em todas as rotas antigas e foi estendido para os 6 novos endpoints analíticos.

## 4. Modificadas

- **`AppShell` (`_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações`):** entrada simples `/analitico` evoluída para grupo expansível `Analítico` com 4 sublinks (`Visão Geral`, `Resumo Financeiro`, `Desempenho por Anúncio`, `Desempenho por Produto`).
- **Dívida técnica `/analitico` (`_reversa_sdd/architecture.md#4-dívidas-técnicas-e-pontos-de-atenção`):** tela `ModulePlaceholder` substituída pela implementação ativa do módulo `analytics`.
- **Modelo de dados (`_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido`):** acréscimo de `analytics_audit_logs` e 4 índices compostos sobre `sales_orders`/`sales_order_items` (migração `0010_analytics_indexes_and_audit`).