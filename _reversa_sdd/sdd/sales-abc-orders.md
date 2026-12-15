# Spec: Módulo Vendas — Pedidos Multicanal e Curva ABC

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `sales-abc-orders` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `sales-abc-orders` entrega o módulo **Vendas** (listagem detalhada de pedidos multicanal com cálculo transparente de receitas, taxas, custos e margem por item/pedido) e a visão de **Curva ABC** (classificação dos produtos em Curvas A, B, C e Z por faturamento e lucratividade).

---

## 2. Contexto e Motivação

**Problema:**
🟡 Os marketplaces exibem o valor bruto da venda, escondendo ou fragmentando comissões, taxas logísticas, impostos, custo do produto e custos eventuais. Sem essa visibilidade item a item, o pequeno empreendedor corre o risco de vender com margem negativa sem perceber.

**Evidências:**
🟡 Baseado no [`prd.md`](../prd.md) e nas 3 telas de referência do Gestor Seller: `Vendas` (lista de cards com filtros avançados, período, loja, conta e colunas `QTD`, `TOTAL`, `PREÇO UNIT.`, `LÍQUIDO DO MARKETPLACE`, `IMPOSTO`, `CUSTO DO PRODUTO`, `CUSTO EXTRA`, `LUCRO`, `MARGEM`), `Vendas - card expandido` (`Data de criação`, `Data de aprovação`, `ID do pedido`, ID externo e demonstrativo financeiro lateral com `+ Adicionar custo eventual`) e `Curva ABC` (4 cards `Curva A/B/C/Z` + tabela ranqueada com badges de curva e destaque em vermelho para margem negativa).

**Por que agora:**
🟡 O objetivo declarado da persona **Arthur** é operar sem ter prejuízo; portanto, transparência financeira por pedido e identificação imediata dos produtos mais lucrativos (ou deficitários) são essenciais no MVP.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Exibir todos os pedidos sincronizados de Mercado Livre, Shopee e TikTok Shop com decomposição financeira completa (bruto, líquido, imposto, custo, custo eventual, lucro e margem %).
- 🟡 G-02: Permitir que o vendedor identifique em menos de 10 segundos quaisquer pedidos ou produtos com margem negativa (destaque visual vermelho).
- 🟡 G-03: Classificar automaticamente os produtos vendidos no período nas Curvas A, B, C e Z para orientar decisões de preço e estoque/catálogo.
- 🟡 G-04: Permitir lançamento de custo eventual por pedido com recálculo imediato do lucro e da margem do pedido.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Precisão do cálculo de lucro vs. repasse do marketplace | 🟡 N/A | 🟡 100% aderente às taxas retornadas pela API + custos cadastrados | 🟡 3 meses |
| 🟡 Tempo de carregamento da lista de vendas / Curva ABC | 🟡 N/A | 🟡 < 500ms para até 5.000 pedidos | 🟡 3 meses |
| 🟡 Cobertura de pedidos com custo de produto associado | 🟡 0% | 🟡 >= 95% (alertando quando custo estiver zerado) | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Exibição de custo de Ads e cálculo de "Lucro Pós Ads" ou "MPA" no MVP (o módulo de Ads está fora do escopo).
- 🟡 NG-02: Emissão de Nota Fiscal (NF-e), geração de etiqueta de envio ou baixa logística dentro da tela de vendas.
- 🟡 NG-03: Conciliação bancária de extratos ou contas a pagar/receber (módulo Financeiro completo está fora do MVP).
- 🟡 NG-04: Pedidos originados da Amazon ou canais fora de Mercado Livre, Shopee e TikTok Shop no MVP.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (consulta vendas e margem em menos de 1 minuto pelo celular durante intervalos no trabalho e analisa a Curva ABC com mais calma à noite).
**Usuário secundário:** 🟡 Nenhum no MVP.

**Jornada atual (sem a feature):**
1. 🟡 Arthur vê notificações de venda nos apps do Mercado Livre, Shopee e TikTok Shop, sem saber quanto realmente sobrou após comissão, frete/taxa logística, imposto e custo da mercadoria.
2. 🟡 Só descobre prejuízos semanas depois ao cruzar planilhas manualmente.

**Jornada futura (com a feature):**
1. 🟡 Arthur abre `Vendas` no PWA pelo celular e vê os cards de cada pedido com o selo de margem verde (lucro saudável), amarelo (atenção) ou vermelho (prejuízo).
2. 🟡 Expande um pedido para conferir a comissão, taxa logística, imposto e custo do produto, ou adiciona um custo eventual (ex.: embalagem extra).
3. 🟡 Acessa `Curva ABC` para ver quais SKUs respondem pela maior parte do faturamento (Curva A) e quais estão dando prejuízo.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve sincronizar periodicamente e via webhook (quando suportado) os pedidos das contas conectadas de Mercado Livre, Shopee e TikTok Shop, armazenando itens, valores brutos, comissões, taxas logísticas e líquido do marketplace. | Must | Dado um novo pedido criado em uma conta Shopee conectada, quando a sincronização executa, então o pedido aparece na lista de `Vendas` com valores brutos, comissão e líquido preenchidos. |
| RF-02 | 🟡 O sistema deve listar os pedidos em `Vendas` com filtros por período (`Últimos 7/15/30 dias`, `Esse mês` ou intervalo personalizado), marketplace/loja, conta e `Filtros Avançados` (status, SKU/título, modalidade logística e margem positiva/negativa). | Must | Dado um filtro de período + conta específica + margem negativa, quando aplicado, então apenas os pedidos correspondentes são exibidos com paginação consistente. |
| RF-03 | 🟡 O sistema deve calcular e exibir por item e pedido os campos `QTD`, `TOTAL`, `PREÇO UNIT.`, `LÍQUIDO DO MARKETPLACE`, `IMPOSTO`, `CUSTO DO PRODUTO`, `CUSTO EXTRA`, `LUCRO` e `MARGEM (%)`, aplicando badge colorida na margem (verde >= 20%, amarelo > 0% e < 20%, vermelho <= 0%). | Must | Dado item vendido por R$ 60,00 com líquido R$ 36,95, imposto R$ 6,00, custo R$ 20,00 e custo extra R$ 0,00, quando exibido, então mostra lucro `R$ 10,95` e margem `18,25%` com badge amarela. |
| RF-04 | 🟡 O usuário deve poder expandir qualquer card de pedido para visualizar `Data de criação`, `Data de aprovação`, `ID do pedido`, identificador externo do anúncio e demonstrativo financeiro completo (`+ Total dos Itens`, `- Comissão`, `- Taxa logística`, `- Imposto`, `- Custo dos produtos`, `- Custo extra/eventual` e `= Lucro do pedido`). | Must | Dado um card na tela de Vendas, quando o usuário clica na seta de expansão, então o painel detalhado abre abaixo do item exibindo todas as parcelas somadas/subtraídas até o lucro final. |
| RF-05 | 🟡 O usuário deve poder clicar em `+ Adicionar custo eventual` dentro do pedido expandido para registrar um valor adicional (>= 0) e descrição opcional, recalculando imediatamente o lucro e a margem do pedido. | Must | Dado um pedido com lucro inicial de R$ 10,95, quando o usuário adiciona custo eventual de R$ 2,95 e salva, então o lucro do pedido passa para R$ 8,00 e a margem é recalculada no ato. |
| RF-06 | 🟡 O sistema deve calcular e exibir a tela `Curva ABC` respeitando os filtros de período, loja e conta, apresentando 4 cards consolidados (`Curva A`, `Curva B`, `Curva C`, `Curva Z`) com `Unidades Vendidas`, `Produtos diferentes`, `Faturamento`, `Lucro Bruto` (valor e %) e tabela ranqueada ordenável com badge de curva por produto. | Must | Dado um período com produtos vendidos e produtos sem venda no catálogo, quando o usuário abre `Curva ABC`, então produtos são classificados por participação acumulada no faturamento (A até 80%, B até 95%, C até 100%, Z = 0 vendas) e os cards somam corretamente os totais. |
| RF-07 | 🟡 O sistema deve permitir configurar a alíquota padrão de imposto (%) por conta ou usuário para cálculo automático do campo `Imposto` sobre o total da venda. | Should | Dado uma alíquota configurada de 10%, quando um pedido de R$ 100,00 é sincronizado, então o campo `Imposto` é calculado automaticamente como R$ 10,00. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário acessa o menu `Vendas` pelo desktop ou PWA.
2. O sistema carrega os pedidos do período padrão (`Últimos 30 dias`) com filtros de loja e conta definidos em `Todas`.
3. O usuário visualiza os cards de pedido com SKU, quantidades, valores, lucro e margem destacada por cor.
4. O usuário expande um pedido específico para auditar comissão, taxa logística, imposto e custo do produto (ou adiciona um custo eventual).
5. O usuário acessa `Curva ABC` no menu lateral para verificar quais produtos concentram 80% do faturamento (`Curva A`) e quais apresentam margem negativa.
6. Resultado: o usuário tem clareza financeira completa de cada venda e do ranking de rentabilidade do portfólio.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Pedido de Produto Sem Custo Associado:**
1. Um pedido chega para um anúncio ainda não associado a um `InternalProduct` (ou com custo `R$ 0,00`).
2. O sistema exibe um indicador visual `"Custo não associado"` ao lado de `Custo do Produto` e oferece link rápido `"Associar produto"` abrindo o vínculo para corrigir os cálculos futuros e retroativos opcionais.

**Fluxo Alternativo B — Visualização Mobile (PWA):**
1. Arthur abre `Vendas` no celular (viewport 360px).
2. As colunas financeiras se reorganizam em layout vertical compacto dentro do card do pedido, mantendo visíveis em destaque o título do item, `Líquido`, `Lucro` e badge de `Margem %`.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | Listagem de `Vendas` e cálculo de `Curva ABC` < 500ms no P95 | Uso de índices por `(user_id, created_at, marketplace, connection_id)` |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Dados já sincronizados ficam disponíveis mesmo se a API de um marketplace oscilar |
| RNF-03 | Precisão Financeira | Aritmética decimal exata (`DECIMAL(12,2)`) em todo cálculo monetário | Evita erros de ponto flutuante (IEEE 754) em centavos |
| RNF-04 | Privacidade Visual | Botão opcional para ocultar valores monetários na tela (ícone olho visto nas referências) | Protege privacidade do Arthur ao consultar o painel no ambiente de trabalho |

---

## 8. Design e Interface

**Componentes afetados:** Páginas `Vendas` (`/vendas`), subcategoria `Vendas > Curva ABC` (`/vendas/curva-abc`), componente `OrderCard` (colapsado e expandido), modal/inline `AdicionarCustoEventual` e barra global de filtros (`Período`, `Loja/Marketplace`, `Conta`, `Filtros Avançados`).

**Comportamento esperado:**
Cards brancos com bordas suaves, barra superior do card mostrando status (bolinha colorida), data/hora, modalidade logística (ícone caminhão) e ícone + nome da conta do marketplace à direita. Tabela limpa do(s) item(ns) com badge de margem colorida (verde/amarelo/vermelho) e seta de expansão centralizada no rodapé do card. Na `Curva ABC`, os 4 cards superiores possuem bordas coloridas distintas (verde A, azul B, laranja C, cinza Z) e a tabela abaixo permite ordenação por colunas.

**Estados da UI:**
- Estado vazio: mensagem "Nenhuma venda encontrada para o período e filtros selecionados." com botão "Limpar filtros".
- Estado de carregamento: skeleton dos cards de pedido / 4 cards da Curva ABC.
- Estado de erro: banner discreto quando a sincronização recente de alguma conta falhou, mantendo visíveis os pedidos já importados.
- Estado de sucesso: atualização instantânea dos totais do card após salvar um custo eventual.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
SalesOrder {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  connection_id: uuid (FK -> MarketplaceConnection.id)
  marketplace: enum ("MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP")
  external_order_id: string
  status: string
  logistic_type: string (nullable)
  order_created_at: timestamp
  order_approved_at: timestamp (nullable)
  gross_total: decimal(12,2)
  marketplace_commission: decimal(12,2)
  shipping_fee: decimal(12,2)
  marketplace_net_amount: decimal(12,2)
  tax_amount: decimal(12,2)
  product_cost_total: decimal(12,2)
  extra_cost_total: decimal(12,2) (soma de custos extras e eventuais)
  net_profit: decimal(12,2)
  margin_pct: decimal(6,2)
  synced_at: timestamp
}

SalesOrderItem {
  id: uuid (PK)
  sales_order_id: uuid (FK -> SalesOrder.id)
  internal_product_id: uuid (FK -> InternalProduct.id, nullable)
  external_listing_id: string
  external_sku: string (nullable)
  title: string
  image_url: text (nullable)
  quantity: integer
  unit_price: decimal(12,2)
  total_price: decimal(12,2)
  unit_cost_snapshot: decimal(12,2)
  extra_cost_snapshot: decimal(12,2)
  item_profit: decimal(12,2)
  item_margin_pct: decimal(6,2)
}

OrderEventualCost {
  id: uuid (PK)
  sales_order_id: uuid (FK -> SalesOrder.id)
  amount: decimal(12,2)
  description: string (nullable)
  created_at: timestamp
}
```

**Migrações necessárias:** Sim — criação das tabelas `SalesOrder`, `SalesOrderItem` e `OrderEventualCost`.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| `marketplace-connections` (tokens ativos) | Obrigatória (para sincronização contínua) | Pedidos já sincronizados permanecem consultáveis; novos pedidos aguardam reconexão |
| APIs de Pedidos/Repasses (Mercado Livre, Shopee, TikTok Shop) | Obrigatória | Em caso de falha temporária, sincronização entra em retry preservando os pedidos existentes |
| `product-listing-management` (`InternalProduct`) | Obrigatória (para custo unitário) | Pedidos de anúncios sem vínculo usam custo `0,00` e exibem alerta de custo não associado |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: Pedido com múltiplos itens diferentes no mesmo carrinho | Comprador adquire 2 ou mais SKUs distintos no mesmo pedido | O card exibe cada item como uma linha na tabela interna e consolida a soma no demonstrativo financeiro expandido do pedido. |
| EC-02: Pedido cancelado ou devolvido após sincronização inicial | Marketplace atualiza status do pedido para cancelado/reembolsado | O sistema atualiza o status do pedido, exclui o pedido cancelado dos totais padrão da Curva ABC e mantém visível via filtro de status. |
| EC-03: Timeout ou indisponibilidade da API do marketplace ao sincronizar pedidos | API externa retorna HTTP 5xx ou timeout > 15s | O job executa retry com backoff exponencial sem duplicar pedidos já gravados (idempotência por `connection_id + external_order_id`). |
| EC-04: Preço líquido retornado com atraso pelo marketplace | Canal envia pedido antes de consolidar taxa exata de comissão/frete | O sistema marca os campos de taxa como estimados/pendentes e atualiza automaticamente na próxima janela de reconciliação do pedido. |
| EC-05: Divisão por zero no cálculo de margem | Pedido com `gross_total = 0` (bonificação ou ajuste) | O sistema define `margin_pct = 0.00%` sem lançar erro de divisão por zero. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória em todas as rotas de vendas e Curva ABC.
- **Autorização:** Usuário visualiza e edita custos eventuais apenas de pedidos pertencentes ao seu `user_id`.
- **Dados sensíveis:** Dados financeiros de faturamento e lucro são confidenciais do vendedor; dados pessoais do comprador final não precisam ser expostos na tela de listagem financeira do MVP.
- **Auditoria:** Registrar adição/remoção de custos eventuais e atualizações manuais de alíquota de imposto.

---

## 13. Plano de Rollout

- **Estratégia:** Ativação automática junto às conexões de marketplace, validando fórmulas de taxas e comissões com pedidos reais de contas piloto de ML, Shopee e TikTok Shop.
- **Como reverter (rollback):** Pausar job de sincronização de pedidos ou desabilitar cálculo de custo eventual via flag preservando leitura dos pedidos gravados.
- **Monitoramento pós-deploy:** Comparar somatório de líquido e comissão contra extratos reais dos 3 canais e monitorar taxa de erros de idempotência.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: A alíquota de imposto deve ser configurável como percentual único por conta de marketplace ou também por produto/NCM? | Médio | Henrique | Antes do `/reversa-plan` |
| OQ-02 | ⚠️ ABERTO: Os limiares da Curva ABC seguirão o padrão clássico 80% / 15% / 5% sobre o faturamento bruto ou sobre o lucro bruto? | Médio | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Snapshot de custo unitário no momento da venda (`unit_cost_snapshot`) | Calcular sempre com o custo atual do produto | Garante que reajustes futuros de custo não distorçam lucros passados já fechados |
| Remover colunas de Ads/MPA do card e da Curva ABC no MVP | Incluir colunas vazias de Ads | Mantém interface fiel ao escopo MVP acordado (Ads fora do MVP) sem poluir a tela com zeros |
| Idempotência de sincronização por `(connection_id, external_order_id)` | Inserção simples por lote | Evita pedidos duplicados durante retries e re-sincronizações |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- Telas de referência Gestor Seller (`Vendas`, `Vendas expandido`, `Curva ABC`)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec do módulo Vendas e Curva ABC |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan`)
