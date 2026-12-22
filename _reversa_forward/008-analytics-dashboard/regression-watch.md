# Regression Watch: Módulo Analítico (`008-analytics-dashboard`)

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`

## Itens de vigilância (regras 🟢)

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada` | Todos os endpoints `/api/analytics/**` exigem sessão autenticada (HTTP `401` sem cookie) e filtram consultas e exportações obrigatoriamente por `userId`. | presença | Ausência de `requireApiSession()` ou query em `PrismaAnalyticsRepository` sem filtro `userId`. |
| W002 | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | O grupo `Analítico` no menu lateral (`AppShell.tsx`) expõe os 4 sublinks oficiais (`Visão Geral`, `Resumo Financeiro`, `Desempenho por Anúncio` e `Desempenho por Produto`) e `/analitico` não renderiza `ModulePlaceholder`. | presença | Retorno de `ModulePlaceholder` em `src/app/analitico/page.tsx` ou remoção/renomeação de qualquer um dos 4 sublinks. |
| W003 | `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | O módulo `analytics` exclui pedidos `CANCELED` e `REFUNDED`, soma valores em centavos e não altera `resolvePeriodRange` UTC usado pelo módulo `sales`. | presença | Inclusão de pedidos cancelados/devolvidos nas agregações analíticas ou alteração indevida em `src/modules/sales/calculations.ts`. |

## Observações (regras 🟡 / decisões de evolução sem peso de regressão legado)

- Agrupamento diário e mensal em `America/Sao_Paulo` (BRT) em `src/modules/analytics/timezone.ts` (`RN-02`).
- Inclusão integral de `MARKETPLACE` + `MANUAL` e `OWN` + `DROPSHIPPING` separados apenas por filtros (`RN-07`).
- Período padrão inicial `Últimos 7 dias` em **Visão Geral** (`RF-02`).
- Exportação em **Desempenho por Produto** com escolha entre `.xlsx` e `.csv`, neutralização contra Formula Injection, limite de `5.000` linhas, timeout de `15 s` e auditoria em `analytics_audit_logs` (`RF-07`).
- Modo de privacidade (botão olho) persistido em `sessionStorage` nas 4 páginas analíticas (`RF-04`).

## Histórico de re-extrações

*(Vazio — será preenchido quando `/reversa` rodar novamente.)*

## Arquivadas

*(Vazio.)*