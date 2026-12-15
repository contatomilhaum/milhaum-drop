# Spec: Conexões de Marketplaces (Contas e OAuth)

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `marketplace-connections` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `marketplace-connections` gerencia a vinculação, autenticação OAuth/API, renovação automática de tokens e status operacional das contas de marketplaces do usuário (**Mercado Livre**, **Shopee** e **TikTok Shop**), permitindo múltiplas contas por canal e alimentando os módulos de Gerenciamento, Vendas e Analítico.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Vendedores operam em diferentes marketplaces simultaneamente e precisam alternar entre painéis isolados porque não há um ponto único de conexão. Um erro comum de concepção seria exigir autenticação por anúncio; na arquitetura correta, a autorização ocorre uma única vez no nível de **conta/loja de marketplace vinculada ao usuário**.

**Evidências:**
🟡 Validado diretamente no [`prd.md`](../prd.md) e observado nas telas de referência do Gestor Seller, que exibem filtros globais por **Marketplace/Loja** (`Todas`) e **Conta** (`Todas`, ex.: `Shopee teste`), além da seção `Configurações` na barra lateral.

**Por que agora:**
🟡 Sem contas de marketplaces conectadas e com tokens renováveis em background, o sistema não consegue importar pedidos para o módulo Vendas, publicar anúncios em 1 clique no módulo Gerenciamento nem calcular métricas no Analítico.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Permitir que o usuário conecte uma nova conta do Mercado Livre, Shopee ou TikTok Shop via OAuth em menos de 2 minutos.
- 🟡 G-02: Garantir renovação automática e transparente de `access_token` via `refresh_token` antes da expiração em >= 99% dos ciclos ativos.
- 🟡 G-03: Suportar múltiplas contas conectadas por marketplace para o mesmo usuário, com identificação por apelido/nome da loja e status de saúde visível.
- 🟡 G-04: Prover lista unificada de contas conectadas para alimentar os filtros globais de Loja e Conta nos módulos Vendas, Analítico e Gerenciamento.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Taxa de sucesso no fluxo OAuth de conexão | 🟡 0% (greenfield) | 🟡 >= 95% das autorizações concluídas | 🟡 3 meses |
| 🟡 Tempo para conectar primeira loja | 🟡 N/A | 🟡 < 120 segundos | 🟡 3 meses |
| 🟡 Uptime de tokens válidos sem reconexão manual | 🟡 N/A | 🟡 >= 99% das contas ativas | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Integração com Amazon, Magalu, Shein ou outros marketplaces além de Mercado Livre, Shopee e TikTok Shop no MVP.
- 🟡 NG-02: Autenticação por usuário/senha do vendedor via scraping ou automação de navegador (apenas APIs oficiais OAuth dos canais).
- 🟡 NG-03: Permissões granulares por sub-usuário dentro de uma mesma conta conectada (conta única no MVP).
- 🟡 NG-04: Conexão de contas de Ads (Mercado Ads, Shopee Ads, TikTok Ads), pois o módulo de Ads está fora do MVP.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (nível técnico iniciante a intermediário; conecta suas lojas à noite pelo computador para centralizar o negócio).
**Usuário secundário:** 🟡 Nenhum no MVP.

**Jornada atual (sem a feature):**
1. 🟡 Arthur abre três abas ou aplicativos diferentes (Mercado Livre, Shopee, TikTok Shop) para cadastrar produtos e conferir pedidos.
2. 🟡 Não possui visão consolidada das lojas em um único painel.

**Jornada futura (com a feature):**
1. 🟡 Arthur acessa `Configurações > Contas e Marketplaces` e clica em "Conectar" no canal desejado.
2. 🟡 Autoriza o aplicativo do **milhaum** na tela oficial do marketplace e retorna automaticamente para o sistema com a conta marcada como `Ativa`.
3. 🟡 Passa a ver essa conta disponível nos filtros globais e nos fluxos de publicação/importação de anúncios sem precisar reconectar a cada produto.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve permitir iniciar fluxo OAuth 2.0 oficial para conectar contas dos marketplaces Mercado Livre, Shopee e TikTok Shop com proteção CSRF via parâmetro `state`. | Must | Dado um usuário autenticado em Configurações, quando clica em "Conectar Mercado Livre", então é redirecionado para a URL oficial com `state` assinado e único por tentativa. |
| RF-02 | 🟡 O sistema deve processar o callback OAuth trocando o código de autorização por `access_token`, `refresh_token`, `external_seller_id` e nome da loja, persistindo os tokens criptografados vinculados ao `user_id`. | Must | Dado um callback OAuth válido com `state` conferido, quando processado pelo sistema, então a conta aparece na lista com status `Ativa` e identificador da loja preenchido. |
| RF-03 | 🟡 O sistema deve suportar múltiplas contas conectadas por marketplace para um mesmo usuário e permitir definir um apelido exibido nos filtros do painel. | Must | Dado um usuário que já possui 1 conta Shopee conectada, quando conecta uma segunda conta Shopee com `external_seller_id` distinto, então ambas ficam listadas e selecionáveis nos filtros de Vendas e Analítico. |
| RF-04 | 🟡 O sistema deve renovar automaticamente o `access_token` antes do vencimento utilizando o `refresh_token` armazenado, marcando a conta como `Requer Reconexão` quando o refresh falhar por revogação. | Must | Dado uma conta com token prestes a expirar, quando o job ou chamada intercepta a expiração, então o novo token é salvo; se o marketplace revogou o acesso, o status muda para `Requer Reconexão` com alerta visível ao usuário. |
| RF-05 | 🟡 O usuário deve poder desconectar (revogar vínculo no sistema) uma conta de marketplace preservando o histórico de vendas já sincronizado para fins analíticos. | Must | Dado uma conta conectada, quando o usuário confirma "Desconectar", então os tokens são removidos, novas sincronizações param e os pedidos históricos permanecem visíveis nos relatórios. |
| RF-06 | 🟡 O sistema deve disparar sincronização inicial de anúncios e histórico recente de pedidos (últimos 90 dias) imediatamente após a primeira conexão bem-sucedida de uma conta. | Should | Dado uma conta recém-conectada, quando o OAuth conclui, então um job assíncrono inicia a importação de anúncios e pedidos dos últimos 90 dias exibindo progresso na interface. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário acessa `Configurações > Marketplaces` e visualiza os cards dos canais suportados (Mercado Livre, Shopee, TikTok Shop) e a lista de contas já conectadas.
2. O usuário clica em "Conectar nova conta" no marketplace escolhido.
3. O sistema gera um `state` temporário (validade de 10 minutos) associado ao `user_id` e redireciona o usuário para a página de autorização oficial do marketplace.
4. O usuário faz login no marketplace e aprova as permissões solicitadas.
5. O marketplace redireciona de volta para a URL de callback do **milhaum**.
6. O sistema valida o `state`, troca o `code` pelos tokens OAuth, busca o identificador da loja, salva a conta criptografada como `Ativa` e agenda a sincronização inicial.
7. Resultado: a loja conectada aparece ativa na lista e passa a integrar filtros, anúncios e pedidos do usuário.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Reconexão de Conta Expirada/Revogada:**
1. Uma conta aparece com status `Requer Reconexão` e um banner de aviso no Dashboard/Configurações.
2. O usuário clica em "Reconectar conta", repete a autorização OAuth para o mesmo `external_seller_id` e o sistema atualiza os tokens mantendo todas as associações de produtos e histórico intactas.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | Processamento do callback OAuth < 2s; listagem de contas < 300ms | Sincronização de histórico ocorre de forma assíncrona em background |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Indisponibilidade impede novas conexões e renovação de tokens |
| RNF-03 | Segurança | Tokens OAuth (`access_token` e `refresh_token`) criptografados em repouso (AES-256-GCM); validação estrita de `state` anti-CSRF | Tokens jamais são expostos no front-end ou logs |
| RNF-04 | Resiliência de API | Respeito a limites de requisição (rate limits) com backoff exponencial | Evita bloqueio das chaves de desenvolvedor pelos marketplaces |

---

## 8. Design e Interface

**Componentes afetados:** Tela `Configurações > Marketplaces` (cards por canal + tabela/cards de contas conectadas), banner global de aviso quando houver conta com status `Requer Reconexão` e seletores globais de `Marketplace` e `Conta` no topo dos módulos Vendas, Analítico e Gerenciamento.

**Comportamento esperado:**
Em desktop e celular (PWA), o usuário vê botões claros com o logotipo do canal (Mercado Livre, Shopee, TikTok Shop), badge de status (`Ativa`, `Sincronizando`, `Requer Reconexão`, `Desconectada`), data da última sincronização e ações de editar apelido, forçar sincronização ou desconectar.

**Estados da UI:**
- Estado vazio: mensagem acolhedora ("Nenhuma loja conectada ainda. Conecte Mercado Livre, Shopee ou TikTok Shop para centralizar suas vendas.") com botões diretos de conexão.
- Estado de carregamento: indicador de "Conectando conta..." durante o retorno do callback e barra/badge "Sincronizando histórico inicial..." após conectar.
- Estado de erro: banner explicativo quando o usuário nega permissão no marketplace ou quando o token expira, com botão direto "Tentar novamente" ou "Reconectar".
- Estado de sucesso: toast de confirmação ("Conta conectada com sucesso!") e exibição imediata nos filtros.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
MarketplaceConnection {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  marketplace: enum ("MERCADO_LIVRE", "SHOPEE", "TIKTOK_SHOP")
  external_seller_id: string (ID oficial da loja no canal)
  store_name: string (nome oficial retornado pela API)
  custom_label: string (apelido opcional definido pelo usuário)
  access_token_encrypted: text
  refresh_token_encrypted: text
  token_expires_at: timestamp
  refresh_expires_at: timestamp (nullable)
  status: enum ("ACTIVE", "SYNCING", "REAUTH_REQUIRED", "DISCONNECTED")
  last_sync_at: timestamp (nullable)
  last_error: text (nullable)
  created_at: timestamp
  updated_at: timestamp
}

OAuthState {
  state_token: string (PK)
  user_id: uuid (FK -> User.id)
  marketplace: enum
  expires_at: timestamp
}
```

**Migrações necessárias:** Sim — criação das tabelas `MarketplaceConnection` e `OAuthState`.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| API OAuth / Seller do Mercado Livre | Obrigatória (para contas ML) | Impede novas conexões e sync do Mercado Livre; mantém operando Shopee, TikTok Shop e dados já sincronizados |
| API OAuth / Open Platform da Shopee | Obrigatória (para contas Shopee) | Impede novas conexões e sync da Shopee; mantém demais canais e dados em cache |
| API OAuth / Partner da TikTok Shop | Obrigatória (para contas TikTok Shop) | Impede novas conexões e sync do TikTok Shop; mantém demais canais e dados em cache |
| Fila de jobs assíncronos / Cron de renovação | Obrigatória | Atrasa sincronização inicial e renovação proativa; sistema faz refresh sob demanda (lazy refresh) como fallback na chamada |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: Usuário nega autorização na tela do marketplace | Callback retorna `error=access_denied` ou sem `code` | O sistema redireciona para `Configurações > Marketplaces` sem criar registro e exibe aviso: "Autorização cancelada no marketplace. Nenhuma conta foi conectada." |
| EC-02: State OAuth expirado ou inválido | Callback recebido após 10 minutos ou com `state` adulterado | O sistema rejeita o callback (HTTP 400), registra tentativa e orienta o usuário a reiniciar a conexão. |
| EC-03: Conta de marketplace já conectada pelo mesmo ou outro usuário | Callback retorna `external_seller_id` já existente em `ACTIVE` | Se for do mesmo usuário, atualiza tokens sem duplicar conta; se estiver ativa em outro `user_id`, bloqueia com erro claro orientando suporte/desconexão prévia. |
| EC-04: Timeout ou indisponibilidade da API do marketplace durante troca de token | API externa retorna HTTP 5xx ou timeout > 10s | O sistema aplica até 2 retries para erros transitórios; persistindo a falha, exibe mensagem de indisponibilidade temporária do canal sem corromper dados existentes. |
| EC-05: Rate limit atingido durante sincronização inicial | Marketplace retorna HTTP 429 | O job pausa conforme cabeçalho `Retry-After` (ou backoff exponencial) e retoma automaticamente sem marcar a conta como desconectada. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória para iniciar OAuth, listar contas e desconectar; o callback OAuth valida a assinatura e o vínculo do `state` ao `user_id`.
- **Autorização:** Cada `MarketplaceConnection` pertence exclusivamente a um `user_id` (validação de propriedade em toda leitura/edição/desconexão).
- **Dados sensíveis:** `access_token` e `refresh_token` devem ser criptografados com chave gerenciada fora do repositório e jamais trafegam ao cliente web/PWA.
- **Auditoria:** Registrar criação de conexão, renovação com falha, troca para `REAUTH_REQUIRED` e desconexão manual.

---

## 13. Plano de Rollout

- **Estratégia:** Feature flag por marketplace (`ENABLE_ML`, `ENABLE_SHOPEE`, `ENABLE_TIKTOK_SHOP`), permitindo liberar um canal conforme sua homologação oficial como App Parceiro for aprovada.
- **Como reverter (rollback):** Desabilitar a feature flag do canal afetado para bloquear novas conexões e pausar jobs de sincronização mantendo leitura histórica.
- **Monitoramento pós-deploy:** Alertas para taxa de falha em refresh token > 2%, erros HTTP 401/429 por canal e latência do callback OAuth.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: As contas de aplicativo desenvolvedor/parceiro no Mercado Livre, Shopee e TikTok Shop já foram solicitadas ou aprovadas para obtenção de `client_id` e `client_secret` de produção? | Alto | Henrique | Antes do `/reversa-coding` |
| OQ-02 | ⚠️ ABERTO: Caso a mesma loja de marketplace tente ser conectada por duas contas diferentes no milhaum, o sistema deve bloquear a duplicidade ou permitir sobrescrever? | Médio | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Autenticação OAuth no nível de conta/loja do usuário | Autenticação por anúncio individual | Confirmado com o usuário e padrão das APIs oficiais dos marketplaces; evita fricção repetitiva |
| Suporte a múltiplas contas por canal desde o MVP | Limitar a 1 conta por marketplace | Filtros de `Loja` e `Conta` das referências do Gestor Seller já pressupõem múltiplas contas (ex.: `Shopee teste`) |
| Preservação do histórico ao desconectar conta | Apagar pedidos ao desconectar loja | Evita perda de dados financeiros e distorção do Dashboard e Curva ABC do vendedor |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- [`personas.md`](../personas.md)
- Telas de referência Gestor Seller (filtros de loja e conta)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec de conexões de marketplaces |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan` / `/reversa-coding`)
