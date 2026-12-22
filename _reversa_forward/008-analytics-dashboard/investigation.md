# Investigation: Módulo Analítico (`008-analytics-dashboard`)

> Identificador: `008-analytics-dashboard`
> Data: `2026-12-22`

## 1. Pesquisa no código existente

- **Cálculos financeiros em centavos (`src/modules/sales/calculations.ts`):** já existem `toCents`, `fromCents`, `computeMarginPct`, `classifyMarginBadge` e `allocateCentsProportionally`. Todas as métricas monetárias de `analytics` podem reutilizar essas funções puras para garantir paridade exata entre `/vendas`, `/vendas/curva-abc` e `/analitico`.
- **Diferença de fuso horário:** `resolvePeriodRange` em `src/modules/sales/calculations.ts` calcula início/fim do dia em UTC (`startOfDayUtc` / `endOfDayUtc`). Para o módulo `analytics`, `RN-02` exige agrupamento e janelas em `America/Sao_Paulo` (BRT). Criar um módulo dedicado `src/modules/analytics/timezone.ts` evita alterar o comportamento de `sales` e mantém `W001`/`W002` protegidos.
- **Reutilização de exportação segura:** o `package.json` já possui `exceljs` (`^4.4.0`), usado em `src/modules/management/product-import.service.ts`. A neutralização de Formula Injection em CSV também já segue o padrão `escapeFormulaCellForExport` documentado em `src/modules/management/types.ts`.
- **Estrutura de pedidos e vínculos:** em `prisma/schema.prisma`, `SalesOrder` guarda `originType` (`MARKETPLACE | MANUAL`), `connectionId`, `marketplace`, `catalogListingId`, `externalListingId`, `status`, `orderCreatedAt` e totais financeiros. `SalesOrderItem` guarda `sourceType` (`OWN | DROPSHIPPING`), `internalProductId`, `supplierProductId`, `externalListingId`, `externalSku`, `quantity`, `unitPrice`, `totalPrice`, `unitCostSnapshot`, `extraCostSnapshot`, `itemNetAmount`, `itemTaxAmount`, `itemProfit`.
- **Navegação atual (`src/components/auth/AppShell.tsx`):** `NAV_ENTRIES` já usa o padrão `href` + `children` expansível no grupo `vendas` (`Vendas` → `Curva ABC`). O grupo `analitico` hoje é apenas `{ id: "analitico", label: "Analítico", href: "/analitico" }`.

## 2. Alternativas avaliadas

### A. Biblioteca de gráficos
| Opção | Prós | Contras | Decisão |
|-------|------|---------|---------|
| **SVG responsivo nativo em React 19** | Zero dependência nova, bundle mínimo em 4G/PWA, controle total de touch tooltip e zoom/reset, sem conflito de tipos com React 19. | Exige implementar cálculo de escalas, curvas/áreas e hitbox de tooltip em código próprio (cerca de 250–350 linhas). | **Escolhida** (`D-03`) |
| `recharts` | Recursos prontos de gráfico de área e tooltip. | Aumenta bundle cliente, tem histórico de ajustes de peer deps com React 19 e exige wrappers extras para toque/zoom preciso. | Descartada |
| `chart.js` / `react-chartjs-2` | Boa performance em canvas. | Menos integrado à acessibilidade/DOM do React e exige dependência extra. | Descartada |

### B. Estratégia de consulta agregada
| Opção | Prós | Contras | Decisão |
|-------|------|---------|---------|
| **Consultas diretas com índices compostos** | Tempo real, zero defasagem, zero jobs de sincronização, alinhado a `Q4 = 4a`. | Em contas muito grandes (dezenas de milhares de pedidos) pode exigir otimização futura. | **Escolhida** (`D-02`) |
| `AnalyticsDailySnapshot` | Leituras constantes muito rápidas em longo prazo. | Exige manter consistência em criação/edição/cancelamento/custos eventuais/link de custo/imposto. | Descartada para o MVP |

### C. Estado do modo de privacidade (ícone olho)
| Opção | Prós | Contras | Decisão |
|-------|------|---------|---------|
| **`sessionStorage` + React Context** | Persiste ao navegar entre as 4 páginas de `Analítico` durante a sessão; zero alteração de schema. | Não sincroniza entre dispositivos diferentes (aceitável para proteção contextual no trabalho). | **Escolhida** (`D-06`) |
| Persistir em `User` / `SalesUserSettings` | Sincroniza entre abas e dispositivos. | Requer migração e request extra para uma ação puramente visual de sessão. | Descartada |

## 3. Padrões aplicáveis

- **Agrupamento temporal BRT:** usar `Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })` para obter `YYYY-MM-DD` (e `.slice(0, 7)` para `YYYY-MM`) de forma imune a mudanças futuras de DST no ambiente Node.js/Vercel.
- **Chave de agrupamento de produto (`productKey`):** reaproveitar a mesma convenção de `buildProductAbcKey` (`OWN:<internalProductId>`, `DROP:<supplierProductId>`, `SKU:<UPPER>`, `TITLE:<lower>`) para consistência com a Curva ABC.
- **Chave de agrupamento de anúncio (`listingKey`):** usar `catalogListingId` quando presente, senão `EXT:<connectionId|MANUAL>:<externalListingId|externalSku>`.
- **Fechamento exato de `Represent. (%)`:** calcular em centésimos de ponto percentual (`basisPoints = Math.round((rowCents * 10000) / totalCents)`), e se a soma divergir de `10000`, somar o resíduo na linha de maior faturamento (garantindo `100,00%` exato).
- **Cálculo de janelas de `Desempenho por Anúncio`:** a partir de `now` em fim do dia BRT (`23:59:59.999` `-03:00`), contar unidades vendidas nos últimos `30`, `60`, `90` e `120` dias (`orderCreatedAt >= startOfWindowBrt`).
- **Prevenção de `CSV Formula Injection`:** prefixar `'` em strings que iniciam com `=`, `+`, `-`, `@`, `\t` ou `\r` e escapar aspas duplas duplicando-as; usar `;` como separador padrão PT-BR.

## 4. Fontes e referências internas

- `_reversa_forward/008-analytics-dashboard/requirements.md`
- `_reversa_sdd/sdd/analytics-dashboard.md`
- `_reversa_sdd/addenda/006-sales-abc-orders.md`
- `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md`
- `src/modules/sales/calculations.ts`
- `src/modules/management/product-import.service.ts`
- `src/components/auth/AppShell.tsx`