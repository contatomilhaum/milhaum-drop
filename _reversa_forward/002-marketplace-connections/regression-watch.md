# Regression Watch: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Cenário: Greenfield (`prd.md` + `_reversa_sdd/sdd/marketplace-connections.md`; sem código legado pré-existente)

## 1. Watch principal (Regras 🟢 confirmadas do legado)

> Vazio — não há regras 🟢 extraídas de código pré-existente nesta rodada greenfield.

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|

## 2. Observações (sem peso de regressão até futura extração `/reversa`)

> Os itens abaixo refletem requisitos originados da spec SDD (🟡) e dos esclarecimentos desta rodada. Ganharão peso de regressão quando uma extração `/reversa` futura os confirmar como 🟢 sobre o código-fonte.

| ID | Origem (arquivo, seção) | Regra observada | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `_reversa_forward/002-marketplace-connections/requirements.md#5` (RF-01, RN-03) | Conexão e reconexão OAuth de lojas exigem `accessTier = ACTIVE`; contas `DEMO` são bloqueadas com HTTP `403 SUBSCRIPTION_REQUIRED`. | `presença` | Endpoint `/connect` ou `/callback` permitindo vincular loja com `accessTier = DEMO`. |
| W002 | `_reversa_sdd/sdd/marketplace-connections.md#61` (RF-01, RF-02) | Parâmetro anti-CSRF `state` tem validade de 10 minutos, uso único atômico via `usedAt` e vínculo estrito ao `userId` autenticado. | `presença` | Callback aceitando `state` reutilizado, expirado ou pertencente a outro usuário. |
| W003 | `_reversa_forward/002-marketplace-connections/requirements.md#4` (RN-06) | Mesma loja (`marketplace` + `external_seller_id`) não pode ficar vinculada em estado não desconectado em dois usuários distintos (`409 STORE_ALREADY_CONNECTED` + índice parcial único). | `presença` | Dois `user_id` distintos mantendo conexão `ACTIVE` para o mesmo `external_seller_id` e canal. |
| W004 | `_reversa_sdd/sdd/marketplace-connections.md#7` (RNF-03) | `access_token` e `refresh_token` são cifrados com AES-256-GCM (`v1:...`) em repouso e jamais retornados em DTOs HTTP, UI ou logs de auditoria. | `ausência` | Campo de token em claro no banco ou exposto no payload de `/api/marketplaces*`. |
| W005 | `_reversa_sdd/sdd/marketplace-connections.md#61` (RF-03, RF-07) | Usuário pode conectar múltiplas contas do mesmo canal com `external_seller_id` distinto e editar `custom_label` (exibindo `storeName` quando nulo). | `presença` | Bloqueio de segunda loja do mesmo marketplace para o mesmo `user_id`. |
| W006 | `_reversa_sdd/sdd/marketplace-connections.md#61` (RF-04) | Renovação de token usa lock *single-flight* por conexão e transita para `REAUTH_REQUIRED` quando o refresh falha por revogação, exibindo alerta global no `AppShell`. | `presença` | Múltiplas chamadas paralelas disparando refreshes duplicados ou conta mantida como `ACTIVE` após `invalid_grant`. |
| W007 | `_reversa_sdd/sdd/marketplace-connections.md#61` (RF-05, RN-04) | Desconexão manual exige confirmação, zera tokens criptografados e altera `status` para `DISCONNECTED` sem excluir o registro da loja. | `presença` | `DELETE` físico da linha em `marketplace_connections` ou manutenção dos tokens após desconectar. |
| W008 | `_reversa_forward/002-marketplace-connections/requirements.md#5` (RF-06, RN-05) | Canais são controlados por feature flags (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`) sem endpoint OAuth simulado na UI, concluindo em `ACTIVE` com `lastSyncAt = null` e `MarketplaceSyncHook`. | `ausência` | Rota de OAuth simulada exposta na UI ou busca prematura de pedidos/anúncios durante o callback desta entrega. |

## 3. Histórico de re-extrações

### Re-extração 2026-12-16 15:54

| ID | Veredito | Observação |
|----|----------|------------|
| W001 | 🟢 verde | Confirmado em `_reversa_sdd/conexao-de-marketplaces/requirements.md` e `domain.md#RN-MKT-01` (403 `SUBSCRIPTION_REQUIRED` para `DEMO`). |
| W002 | 🟢 verde | Confirmado em `conexao-de-marketplaces/design.md` (TTL 10 min, consumo único SHA-256 e validação de `userId`). |
| W003 | 🟢 verde | Confirmado em `conexao-de-marketplaces/requirements.md` e `domain.md#RN-MKT-02` (`409 STORE_ALREADY_CONNECTED` / `RN-06`). |
| W004 | 🟢 verde | Confirmado em `conexao-de-marketplaces/requirements.md` (AES-256-GCM `v1:...`, DTOs públicos e auditoria não expõem tokens). |
| W005 | 🟢 verde | Confirmado em `conexao-de-marketplaces/requirements.md` (múltiplas lojas por canal e `customLabel`). |
| W006 | 🟢 verde | Confirmado em `conexao-de-marketplaces/design.md` (`inFlightRefreshes`, transição `REAUTH_REQUIRED` e alerta global no `AppShell`). |
| W007 | 🟢 verde | Confirmado em `_reversa_sdd/state-machines.md#1` (`confirm: true`, limpeza de tokens e `status = DISCONNECTED` sem delete físico). |
| W008 | 🟢 verde | Confirmado em `conexao-de-marketplaces/requirements.md` (`ENABLE_*`, `lastSyncAt = null`, `NoopMarketplaceSyncHook`). |

## 4. Arquivadas

> Vazio.
