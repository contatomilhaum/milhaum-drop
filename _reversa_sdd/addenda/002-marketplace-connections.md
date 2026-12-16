# Adendo de Entrega: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14T16:19:00-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-14.

Superado pela re-extração de 2026-12-16.

## Resumo da entrega

Foi entregue o módulo de conexões OAuth 2.0 no nível de conta/loja do **milhaum** para **Mercado Livre**, **Shopee** e **TikTok Shop**, permitindo a usuários com assinatura ativa (`ACTIVE`) conectar múltiplas contas por canal, atribuir apelidos customizados para os filtros globais, renovar tokens automaticamente com lock *single-flight* e transição para `Requer Reconexão` em caso de revogação, e desconectar lojas preservando histórico. Conforme definido no esclarecimento da feature, o acesso mantém a trava `DEMO` vs. `ACTIVE` herdada de `001-user-authentication`, adota conectores oficiais completos sem fluxo simulado na UI, bloqueia vínculo ativo duplicado da mesma loja entre usuários distintos (`RN-06`) e conclui conexões diretamente como `Ativa` com `last_sync_at = null` e ponto de extensão `MarketplaceSyncHook` pronto para os módulos Gerenciamento e Vendas. Todas as **33 ações** previstas em `actions.md` foram concluídas e registradas em `progress.jsonl`.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4-escopo-in` | `componente-novo` | Conexões OAuth no nível de conta/loja implementadas para Mercado Livre, Shopee e TikTok Shop em `/configuracoes/marketplaces`, com seletores globais (`MarketplaceFilterBar`) e alerta global `REAUTH_REQUIRED` no `AppShell` (`RF-01` a `RF-08`). |
| `_reversa_sdd/sdd/marketplace-connections.md` | `#6-requisitos-funcionais` | `componente-novo` | Implementados `RF-01` a `RF-08` com conectores oficiais por canal (PKCE no Mercado Livre e HMAC-SHA256 na Shopee e TikTok Shop), trava `DEMO` vs. `ACTIVE` (`RN-03`), sem endpoint OAuth simulado na interface (`RN-05`) e concluindo conexão como `ACTIVE` com gancho `MarketplaceSyncHook` para os módulos futuros (`RF-06`). |
| `_reversa_sdd/sdd/marketplace-connections.md` | `#7-requisitos-não-funcionais` | `componente-novo` | Tokens cifrados em repouso com AES-256-GCM (`v1:<iv>:<tag>:<cipher>`), `state` anti-CSRF persistido por hash SHA-256 com uso único (10 min), timeout de 10 s, até 2 retries para HTTP 5xx/rede e respeito a `Retry-After` em HTTP 429. |
| `_reversa_sdd/sdd/marketplace-connections.md` | `#9-modelo-de-dados` | `componente-novo` | Migração `0002_marketplace_connections` aplicada no PostgreSQL criando `marketplace_connections` (com tokens nullable para desconexão preservando histórico e índice parcial único `marketplace_connections_active_seller_uniq`), `marketplace_oauth_states` e `marketplace_audit_logs`. |
| `_reversa_sdd/sdd/marketplace-connections.md` | `#14-open-questions` | `componente-novo` | Questões `OQ-01` e `OQ-02` resolvidas em `/reversa-clarify`: conectores oficiais sem modo simulado na UI com validação por suíte automatizada (`OQ-01`) e bloqueio de duplicidade de loja ativa entre usuários distintos (`OQ-02` / `RN-06`). |

## Regras sob vigilância

- `W001`, `W002`, `W003`, `W004`, `W005`, `W006`, `W007`, `W008` *(observações greenfield sem peso de regressão até futura re-extração `/reversa`)* — detalhes em `_reversa_forward/002-marketplace-connections/regression-watch.md`.

## Fontes

- `_reversa_forward/002-marketplace-connections/legacy-impact.md`
- `_reversa_forward/002-marketplace-connections/regression-watch.md`
- `_reversa_forward/002-marketplace-connections/requirements.md`
- `_reversa_forward/002-marketplace-connections/progress.jsonl`
