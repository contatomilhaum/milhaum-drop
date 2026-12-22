# Roadmap: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`
> Requirements: `_reversa_forward/011-admin-supplier-orders/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

A feature adiciona o estado `PAID` ao enum `SupplierOrderStatus` (`CREATED | PAID | SENT | CANCELED`) via migração SQL aditiva `0012_supplier_order_status_paid` (atualizando também o tipo TypeScript em `src/modules/sales/types.ts`). No módulo `src/modules/admin/`, cria-se `AdminSupplierOrdersService` e `PrismaAdminSupplierOrdersRepository` com: (1) listagem global paginada com filtros por status, pendência documental (`WITH_RECEIPT`, `WHATSAPP`, `MISSING_LABEL`), busca textual e período em BRT (reutilizando helpers de fuso de `src/modules/analytics/timezone.ts`); (2) contadores resumidos (Total, `CREATED`, `PAID`, `SENT`, `CANCELED`); (3) detalhe sem dados sensíveis extras do vendedor e com `pixKey` mascarada + `copyableSummary`; e (4) transição atômica de status em transação `Serializable` permitindo apenas `CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT` e `PAID → CANCELED`, devolvendo automaticamente a quantidade ao estoque (`OUT_OF_STOCK → IN_STOCK` se `> 0`) quando `trackQuantity = true` no cancelamento. Na interface, `/admin/pedidos-fabricantes` oferece tabela/cartões responsivos, drawer com botão **Copiar resumo**, links seguros de comprovantes/etiqueta e confirmação explícita de transição.

## 2. Princípios aplicados

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Monólito modular e factories | Estende `src/modules/admin/` com `AdminSupplierOrdersRepository`, `PrismaAdminSupplierOrdersRepository` e `InMemoryAdminSupplierOrdersRepository`. | respeita |
| Autorização estrita no servidor | Reutiliza `requireAdminPageSession` e `requireAdminApiSession` (`009-admin-panel-users`). | respeita |
| Atomicidade e consistência de estoque | Transação `Serializable` para atualização de status + estorno de estoque + auditoria (`admin_audit_logs`). | respeita |
| Zero novas dependências externas | Reutiliza helpers de fuso (`analytics/timezone.ts`) e `maskPixKey` (`admin/dropshipping.types.ts`). | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Adicionar `PAID` em `SupplierOrderStatus` via `ALTER TYPE "SupplierOrderStatus" ADD VALUE IF NOT EXISTS 'PAID' AFTER 'CREATED'`. | Estritamente aditivo, sem reescrever linhas existentes nem causar downtime. | Criar coluna separada `paymentStatus` (espalharia a máquina de estados em 2 campos). | 🟢 |
| D-02 | Matriz explícita `ALLOWED_TRANSITIONS` (`CREATED: ["PAID", "CANCELED"]`, `PAID: ["SENT", "CANCELED"]`, `SENT: []`, `CANCELED: []`). | Garante no servidor as regras exatas da decisão `2d` (`HTTP 409 INVALID_STATUS_TRANSITION`). | Aceitar qualquer string de status livremente. | 🟢 |
| D-03 | Estorno automático de estoque dentro da mesma transação `Serializable` ao entrar em `CANCELED` (`CREATED`/`PAID → CANCELED`), mapeando conflito `P2034` para HTTP `409`. | Impede dupla devolução em requisições concorrentes e garante atomicidade com a troca de status (`1a`, `RN-05`). | Estorno assíncrono ou manual. | 🟢 |
| D-04 | Reutilizar `brtDayStartUtc` / `brtDayEndUtc` (ou lógica equivalente de `America/Sao_Paulo`) de `src/modules/analytics/timezone.ts`. | Mantém consistência de datas em BRT em todo o **milhaum** (`RN-03`). | Filtrar em UTC puro (deslocaria pedidos após 21h BRT). | 🟢 |
| D-05 | Reutilizar `maskPixKey` (`admin/dropshipping.types.ts`) no detalhe e na auditoria. | Protege contra exposição desnecessária de chaves PIX completas (`RN-02`). | Expor chave inteira sem necessidade operacional no acompanhamento. | 🟢 |

## 4. Premissas

> Nenhuma `[DÚVIDA]` permaneceu aberta após a sessão de esclarecimentos de `2026-12-22`.

| Premissa | Origem | Risco se errada |
|----------|--------|-----------------|
| `n/a` | Seções 9 e 10 | — |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| `SupplierOrderStatus` (`prisma/schema.prisma`, `src/modules/sales/types.ts`) | `_reversa_sdd/addenda/006-sales-abc-orders.md` | delta-de-dados | Adiciona valor `PAID` entre `CREATED` e `SENT`. |
| `src/modules/admin/` | `_reversa_sdd/addenda/009-admin-panel-users.md` | componente-novo | Adiciona `supplier-orders.types.ts`, `supplier-orders.service.ts` e `prisma-admin-supplier-orders.repository.ts`. |
| `src/app/api/admin/supplier-orders/**` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | contrato-novo | 3 Route Handlers REST (`GET /`, `GET /[id]`, `PATCH /[id]/status`). |
| `src/app/admin/pedidos-fabricantes/page.tsx` e `src/components/admin/supplier-orders/*` | `_reversa_sdd/inventory.md#4-pontos-de-entrada-e-configurações` | componente-novo | Tela com 5 contadores, filtros, destaque de WhatsApp/etiqueta pendente, drawer com **Copiar resumo** e transição de status. |
| `src/components/auth/AppShell.tsx` e `src/app/admin/page.tsx` | `_reversa_sdd/addenda/009-admin-panel-users.md` | regra-alterada | Ativa sublink **Pedidos para Fabricantes** e card em `/admin`. |

## 6. Delta no modelo de dados

- Detalhe completo em: `_reversa_forward/011-admin-supplier-orders/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| API Administrativa de Pedidos para Fabricantes (`/api/admin/supplier-orders/**`) | HTTP REST JSON | `_reversa_forward/011-admin-supplier-orders/interfaces/admin-supplier-orders-api.md` |

## 8. Plano de migração

1. Atualizar `enum SupplierOrderStatus` em `prisma/schema.prisma`.
2. Criar migração SQL `prisma/migrations/0012_supplier_order_status_paid/migration.sql` com `ALTER TYPE "SupplierOrderStatus" ADD VALUE IF NOT EXISTS 'PAID' AFTER 'CREATED';`.
3. Rodar `npx prisma generate` (e `npx prisma migrate deploy` no ambiente alvo).

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Duplo estorno de estoque em cliques ou requisições simultâneas de cancelamento. | alto | baixo | Transação `Serializable` + checagem de status atual antes de devolver estoque; se já `CANCELED`, retorna idempotente `changed: false` sem somar estoque. |
| Transição inválida via API (`CREATED → SENT` ou `SENT → CANCELED`). | alto | médio | Validação estrita contra `ALLOWED_TRANSITIONS` retornando HTTP `409`. |
| Estorno quando `trackQuantity = false`. | médio | baixo | Apenas incrementa `quantity` quando `trackQuantity === true` (registrando `stockRestored: 0` na auditoria quando não controlado). |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm run typecheck`, `npm test` e `npm run build` verdes
- [ ] `legacy-impact.md` e `regression-watch.md` gerados

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-plan` | reversa |
