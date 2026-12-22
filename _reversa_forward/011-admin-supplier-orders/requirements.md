# Requirements: Painel Administrador — Gestão de Pedidos para Fabricantes

> Identificador: `011-admin-supplier-orders`
> Data: `2026-12-22`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Esta feature entrega a área **Pedidos para Fabricantes** (`/admin/pedidos-fabricantes`) no painel **Administrador** do **milhaum**, concluindo o trio de funções administrativas planejadas após `009-admin-panel-users` e `010-admin-dropshipping-catalog`. Ela permite que usuários com papel `ADMIN` visualizem globalmente todos os pedidos ao fabricante criados pelos vendedores (`SupplierOrder`), filtrem por status (`CREATED`, `PAID`, `SENT`, `CANCELED`), pendência documental, fornecedor/marca, vendedor e período, confiram documentos enviados e marcação de envio via WhatsApp, copiem o resumo pronto do pedido e atualizem o status operacional com estorno automático de estoque em cancelamentos e auditoria obrigatória.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração` | Define o papel `UserRole` (`USER` \| `ADMIN`), as guardas server-side, o menu exclusivo **Administrador** e a tabela `admin_audit_logs`. | 🟢 |
| `_reversa_sdd/addenda/010-admin-dropshipping-catalog.md#impacto-por-artefato-da-extração` | Registra o gerenciamento global de produtos, variações e fornecedores com chave PIX em `/admin/dropshipping`. | 🟢 |
| `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | Confirma o despacho de pedidos ao fabricante com trava `ACTIVE` + Cadastro de Pessoas Físicas (`CPF`) completo e reserva atômica de estoque. | 🟢 |
| `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#resumo-da-entrega` | Confirma a geração de QR Code PIX por marca, upload de comprovantes (`PDF`, `PNG`, `JPG`, `WebP` até `5 MB`), etiqueta de despacho opcional e checkbox `"Desejo enviar documentos pelo WhatsApp"`. | 🟢 |
| `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#atualização-2026-12-22-emenda-e001` | Confirma que `recipientSummary` tornou-se opcional porque os dados do destinatário são repassados via etiqueta de despacho. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Administrador da plataforma (`ADMIN`) | Acompanhar todos os pedidos enviados por vendedores aos fabricantes, confirmar pagamento (`PAID`), despachar (`SENT`) ou cancelar (`CANCELED`) com estorno automático de estoque. | O administrador abre **Administrador > Pedidos para Fabricantes**, filtra por status `CREATED`, confere o comprovante e a etiqueta, copia o resumo do pedido, marca como `PAID` e, após encaminhar ao fabricante, marca como `SENT`. |
| Vendedor padrão (`USER`) | Acompanhar apenas os próprios pedidos na tela `/vendas`, sem acesso à visão global administrativa. | O vendedor não vê o sublink **Pedidos para Fabricantes** no menu lateral e é bloqueado caso tente acessar `/admin/pedidos-fabricantes` ou a Interface de Programação de Aplicações (API) administrativa. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01 (Autorização administrativa exclusiva):** Todas as páginas em `/admin/pedidos-fabricantes/**` e todos os endpoints administrativos de pedidos para fabricantes exigem sessão válida e papel `ADMIN`, redirecionando usuários comuns silenciosamente para `/` em páginas e retornando código de status do Protocolo de Transferência de Hipertexto (HTTP) `403` na API com registro em auditoria. 🟢
   - Origem no legado: `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração`
   - Tipo: nova
2. **RN-02 (Visão global multivendedor sem segredos):** A listagem e o detalhe administrativo exibem pedidos de todos os vendedores (`name` e `email` do vendedor, sem expor CPF, telefone, hash de senha ou tokens de sessão/marketplace), preservando os valores financeiros históricos gravados no momento da criação (`unitCostSnapshot`, `pixAmount`). 🟢
   - Origem no legado: `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração`
   - Tipo: nova
3. **RN-03 (Agrupamento de datas em Horário de Brasília — BRT):** O filtro por período e a exibição de datas convertem os instantes armazenados em Tempo Universal Coordenado (UTC) para o fuso `America/Sao_Paulo`, mantendo consistência com o módulo Analítico. 🟢
   - Origem no legado: `_reversa_sdd/addenda/008-analytics-dashboard.md#resumo-da-entrega`
   - Tipo: nova
4. **RN-04 (Máquina de estados e transições válidas — inclui `PAID`):** O ciclo de vida de `SupplierOrderStatus` passa a incluir o estado `PAID` (`CREATED`, `PAID`, `SENT`, `CANCELED`). Transições válidas são exclusivamente: `CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT` e `PAID → CANCELED`. Os estados `SENT` e `CANCELED` são finais e irreversíveis (qualquer tentativa de transição inválida retorna HTTP `409`). Toda alteração executa em transação única e grava auditoria administrativa com administrador executor, pedido alvo, status anterior, novo status, justificativa opcional (até `300` caracteres) e endereço de protocolo de internet (IP) anonimizado. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `2d`) + `_reversa_sdd/addenda/006-sales-abc-orders.md`
   - Tipo: alterada (adiciona estado `PAID` entre `CREATED` e `SENT`)
5. **RN-05 (Estorno automático de estoque ao cancelar):** Sempre que um pedido transitar de `CREATED` ou `PAID` para `CANCELED`, o sistema deve devolver automaticamente `quantity` ao estoque da variação (`SupplierVariantInventory`) ou do produto simples (`SupplierProduct`) correspondente **quando `trackQuantity = true`**, alterando `availabilityStatus` de `OUT_OF_STOCK` para `IN_STOCK` caso a quantidade resultante seja maior que `0`. A operação ocorre na mesma transação da mudança de status para impedir dupla devolução ou estado parcial. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `1a`)
   - Tipo: nova
6. **RN-06 (Sinalização de pendência documental e resumo copiável):** O painel deve destacar claramente pedidos que ainda não possuem etiqueta de despacho anexada e pedidos marcados com `sendViaWhatsapp = true` (envio manual de documentos pelo WhatsApp), além de permitir abrir/baixar comprovantes e etiquetas com segurança e copiar o resumo pronto (`copyableSummary`) para encaminhamento ao fabricante. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `3a`) + `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#resumo-da-entrega`
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O menu lateral do grupo **Administrador** (somente para `ADMIN`) deve exibir o sublink **Pedidos para Fabricantes** (`/admin/pedidos-fabricantes`), e o card correspondente em `/admin` deve ficar clicável. | Must | Usuário `USER` não vê o link e é redirecionado silenciosamente para `/`; usuário `ADMIN` acessa a rota com destaque ativo no menu. | 🟢 |
| RF-02 | A tela `/admin/pedidos-fabricantes` deve exibir `5` contadores resumidos (Total, `CREATED`, `PAID`, `SENT` e `CANCELED`) consistentes com a base global. | Should | Com base vazia, todos os contadores exibem `0`; com pedidos nos 4 status, os totais batem exatamente com os registros existentes. | 🟡 |
| RF-03 | A tela deve listar pedidos ao fabricante com paginação (`20` padrão; opções `10`, `20`, `50`), busca textual (por SKU, fornecedor, marca, nome/e-mail do vendedor ou referência externa da venda) e filtros combináveis por status (`ALL`, `CREATED`, `PAID`, `SENT`, `CANCELED`), pendência de documento (`ALL`, `WITH_RECEIPT`, `WHATSAPP`, `MISSING_LABEL`) e período (`from`/`to` em BRT). | Must | Busca aceita `0` a `120` caracteres insensível a maiúsculas/minúsculas; estado vazio exibe mensagem clara e botão para limpar filtros. | 🟢 |
| RF-04 | O administrador deve poder abrir o detalhe de um pedido exibindo vendedor, produto/variação, SKU, quantidade, custo unitário snapshot, valor PIX e chave PIX mascarada, status dos documentos (`paymentReceiptUrls`, `shippingLabelUrl` e `sendViaWhatsapp`), links seguros para abrir comprovantes e etiqueta, texto `copyableSummary` e botão **Copiar resumo**. | Must | Nenhum dado pessoal sensível extra (CPF, telefone ou endereço do vendedor) nem credencial é retornado no detalhe; pedidos sem etiqueta ou com `recipientSummary` vazio renderizam sem erro; botão **Copiar resumo** copia `copyableSummary` e exibe confirmação visual. | 🟢 |
| RF-05 | O administrador deve poder atualizar o status de um pedido seguindo exclusivamente as transições permitidas (`CREATED → PAID`, `CREATED → CANCELED`, `PAID → SENT`, `PAID → CANCELED`) com confirmação explícita e justificativa opcional (até `300` caracteres). | Must | Ao cancelar (`CREATED`/`PAID → CANCELED`), o estoque é devolvido atomicamente quando `trackQuantity = true` (`RN-05`); transições inválidas (`SENT → CANCELED`, `CREATED → SENT`, `CANCELED → *`, `PAID → CREATED`) retornam HTTP `409`; chamadas idempotentes com o mesmo status não duplicam auditoria nem estoque. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Segurança | Verificações de papel `ADMIN` executadas exclusivamente no servidor em páginas e endpoints `/api/admin/supplier-orders/**`. | Reutiliza as guardas de `009-admin-panel-users` (`RN-01`). | 🟢 |
| Segurança | Links de documentos (`paymentReceiptUrls`, `shippingLabelUrl`) abrem com proteção (`rel="noopener noreferrer"`). | Evita ataques via abas externas ou conteúdo enviado pelo usuário. | 🟢 |
| Desempenho | Listagem paginada deve responder em até `500 ms` no percentil 95 (`p95`) para bases de até `10.000` pedidos ao fabricante. | Índices e paginação no servidor. | 🟡 |
| Confiabilidade | Transições de status e estorno de estoque executam na mesma transação com isolamento adequado (`Serializable` ou atualização condicional por status anterior) evitando dupla devolução de estoque em cliques/chamadas concorrentes. | Integridade operacional e financeira (`RN-05`). | 🟢 |
| Usabilidade | Layout responsivo de `360 px` (celular) até `1280 px+` (desktop), adequado ao Aplicativo Web Progressivo (PWA) do **milhaum**. | Consistência com `/admin/usuarios` e `/admin/dropshipping`. | 🟢 |
| Observabilidade | Toda transição de status, estorno de estoque e tentativa de acesso negada são gravadas em auditoria com IP anonimizado e carimbo UTC. | Rastreabilidade alinhada às features `009` e `010`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Bloqueio de acesso para usuário comum (RF-01, RN-01)
  Dado que um usuário autenticado possui role igual a "USER"
  Quando ele acessa "/admin/pedidos-fabricantes" ou chama a API administrativa de pedidos ao fabricante
  Então a página redireciona silenciosamente para "/" e a API retorna HTTP 403 com registro em auditoria

Cenário: Listagem global com filtros e estado vazio (RF-02, RF-03)
  Dado que existem pedidos de múltiplos vendedores com status CREATED, PAID, SENT e CANCELED
  Quando o administrador filtra por status "PAID" e busca um termo inexistente
  Então o sistema exibe estado vazio informativo com botão para limpar filtros

Cenário: Visualização de detalhe, documentos, WhatsApp e copiar resumo (RF-04, RN-06)
  Dado que existe um pedido com 1 comprovante anexado, sendViaWhatsapp igual a true e sem etiqueta de despacho
  Quando o administrador abre o detalhe do pedido e aciona "Copiar resumo"
  Então o sistema exibe o link do comprovante, destaca "Envio via WhatsApp" e "Etiqueta pendente", e copia copyableSummary

Cenário: Fluxo completo CREATED para PAID para SENT com auditoria (RF-05, RN-04)
  Dado que existe um pedido com status "CREATED"
  Quando o administrador confirma a alteração para "PAID" e em seguida confirma para "SENT"
  Então o pedido avança por PAID até SENT e cada transição grava um evento próprio na auditoria

Cenário: Cancelamento de CREATED ou PAID estorna estoque automaticamente (RF-05, RN-05)
  Dado que uma variação com trackQuantity igual a true está com quantidade 0 e status OUT_OF_STOCK após um pedido de 2 unidades em status "PAID"
  Quando o administrador cancela o pedido para "CANCELED"
  Então a variação volta para quantidade 2 e status IN_STOCK na mesma transação, e o evento de auditoria registra o estorno

Cenário: Bloqueio de transições inválidas (RF-05, RN-04)
  Dado que um pedido está com status "CREATED" e outro está com status "SENT"
  Quando o administrador tenta alterar CREATED diretamente para SENT ou SENT para CANCELED
  Então o sistema recusa ambas com HTTP 409 mantendo os status originais inalterados
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Completa a navegação exclusiva do painel **Administrador**. |
| RF-02 | Should | Dá visibilidade rápida das filas `CREATED`, `PAID`, `SENT` e `CANCELED`. |
| RF-03 | Must | Essencial para localizar pedidos entre múltiplos vendedores e fabricantes. |
| RF-04 | Must | Permite conferir comprovante, etiqueta, WhatsApp e copiar resumo antes de despachar. |
| RF-05 | Must | Cumpre o fluxo operacional `CREATED → PAID → SENT` / cancelamento com estorno automático. |

## 9. Esclarecimentos

### Sessão 2026-12-22

- **Q:** Quando o administrador cancelar um pedido ao fabricante (`CANCELED`), o que deve acontecer com o estoque do produto/variação?
  **R:** Opção **a** — Devolver automaticamente a quantidade reservada ao estoque (quando `trackQuantity = true`, e voltar `OUT_OF_STOCK` para `IN_STOCK` se ficar `> 0`) na mesma transação.
- **Q:** Quais transições de status devem ser permitidas para um pedido ao fabricante?
  **R:** Opção **d** — Novo ciclo `CREATED > PAID > SENT` / `CANCELED`, permitindo cancelar **somente** a partir de `CREATED` ou `PAID` (`SENT` e `CANCELED` são finais).
- **Q:** No detalhe do pedido, quais facilidades operacionais deseja incluir para encaminhamento ao fabricante?
  **R:** Opção **a** — Botão **Copiar resumo** (`copyableSummary`) + destaque visual/filtro para pedidos com **Envio via WhatsApp** e **Etiqueta pendente**.

## 10. Lacunas

> Nenhuma lacuna em aberto após a sessão de esclarecimentos de `2026-12-22`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-requirements` como terceira e última fatia do painel Administrador | reversa |
| 2026-12-22 | Esclarecimentos integrados por `/reversa-clarify` (novo status `PAID`, transições estritas com cancelamento apenas de `CREATED`/`PAID`, estorno automático de estoque e botão **Copiar resumo**) | reversa |
