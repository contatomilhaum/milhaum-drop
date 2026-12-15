# Spec: Catálogo de Dropshipping e Pedidos a Fabricantes

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `dropshipping-catalog` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `dropshipping-catalog` entrega o módulo **Dropshipping** do MVP, permitindo que o lojista explore o catálogo virtual de produtos de fabricantes parceiros, salve itens em sua lista **"Meus Anúncios"**, inspecione variações e estoque por SKU em tempo real, envie os itens para publicação nos marketplaces e crie pedidos diretos aos fabricantes após passar pela trava de validação cadastral (CPF).

---

## 2. Contexto e Motivação

**Problema:**
🟡 Pequenos e médios empreendedores querem iniciar no e-commerce sem imobilizar capital em estoque próprio, mas ferramentas tradicionais como Gestor Seller, Bling e Olist não oferecem um módulo integrado de catálogo de fabricantes com fluxo de pedido protegido.

**Evidências:**
🟡 Definido no [`prd.md`](../prd.md) e consolidado no `handoff.md` (projeto "Meus Anúncios" e Fluxo de Vendas), que especifica lista personalizada por usuário, busca e paginação client-side/rápida, sanfona de variações com estoque por SKU, trava de perfil/CPF antes de `CriarPedido`, exclusão segura com modal e proteção contra duplo clique.

**Por que agora:**
🟡 O módulo Dropshipping é o principal diferencial competitivo do **milhaum** para atrair o público de entrada (Arthur) e validar a premissa de negócio nos primeiros 3 meses.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Permitir que o lojista navegue pelo catálogo virtual dos fabricantes e adicione ou remova produtos em "Meus Anúncios" em menos de 30 segundos.
- 🟡 G-02: Exibir variações (nome, SKU da variante e disponibilidade de estoque) de forma clara e atualizada para evitar venda sem estoque.
- 🟡 G-03: Impedir 100% das criações de pedido ao fabricante quando o usuário não possuir CPF/dados obrigatórios preenchidos, direcionando ao preenchimento sem perder a seleção do produto.
- 🟡 G-04: Integrar produtos escolhidos do Dropshipping ao módulo `product-listing-management` para publicação nos marketplaces com preço de custo pré-preenchido do fabricante.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Lojistas ativos com >= 1 item em "Meus Anúncios" | 🟡 0% | 🟡 >= 70% dos usuários ativos | 🟡 3 meses |
| 🟡 Taxa de sucesso na conclusão de pedido pós-trava de CPF | 🟡 N/A | 🟡 >= 90% dos fluxos iniciados | 🟡 3 meses |
| 🟡 Divergência de estoque entre catálogo e pedido | 🟡 N/A | 🟡 < 2% dos pedidos criados | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Painel administrativo completo para fabricantes externos fazerem autoatendimento de cadastro de fábricas nesta primeira versão (o catálogo é mantido/sincronizado pela operação do milhaum).
- 🟡 NG-02: Split automático de pagamentos via gateway financeiro entre marketplace, vendedor e fabricante no MVP.
- 🟡 NG-03: Cotação automática de frete multi-transportadora fora das regras dos marketplaces ou envio direto ao fabricante.
- 🟡 NG-04: Rastreamento logístico automatizado com webhooks de Correios/transportadoras além do status do pedido registrado junto ao fabricante.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (trabalha em outro emprego, escolhe produtos do catálogo à noite para vender sem estoque e envia pedidos ao fabricante conforme recebe vendas).
**Usuário secundário:** 🟡 Operação interna / fabricante que recebe o pedido gerado (via plataforma ou resumo estruturado).

**Jornada atual (sem a feature):**
1. 🟡 Arthur precisa negociar manualmente com fornecedores, pedir planilhas de estoque desatualizadas e conferir disponibilidade via WhatsApp.
2. 🟡 Corre risco de vender um tamanho ou cor esgotada no marketplace.

**Jornada futura (com a feature):**
1. 🟡 Arthur navega no Catálogo de Fabricantes, vê preço de custo, variações e estoque disponível e adiciona os itens desejados em "Meus Anúncios".
2. 🟡 Envia os itens selecionados para publicação nos marketplaces com 1 clique via Gerenciamento.
3. 🟡 Ao receber uma venda, acessa "Meus Anúncios", clica em `Criar Pedido`, completa seu CPF caso ainda não tenha preenchido e envia o pedido diretamente para o fabricante com variação, SKU e quantidade exatos.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve exibir o Catálogo Virtual de Dropshipping com listagem de produtos de fabricantes contendo imagem, título, preço de custo para o lojista, estoque agregado e botão toggle `"Adicionar aos anúncios"` / `"Remover dos anúncios"`. | Must | Dado um produto disponível no catálogo, quando o usuário clica em "Adicionar aos anúncios", então o ID do produto é salvo em sua lista pessoal e o botão alterna para "Remover dos anúncios". |
| RF-02 | 🟡 O sistema deve exibir a aba/página `"Meus Anúncios"` filtrada pelo `user_id`, com busca por nome ou SKU (suporte a tecla Enter e botão Limpar), paginação de 10 itens por página e mensagens contextuais de estado vazio (lista vazia vs. busca sem resultado). | Must | Dado um usuário com 14 produtos em "Meus Anúncios", quando acessa a página, então vê 10 itens na página 1 e 4 na página 2; ao buscar termo inexistente, vê "Nenhum anúncio encontrado com essa busca." |
| RF-03 | 🟡 O sistema deve exibir, em cada card de produto com variações, um botão toggle `"Ver variações"` que expande e recolhe uma tabela interna com as colunas `Variação`, `SKU` e `Estoque` (quantidade numérica, `"Sim"` ou `"Esgotado"` em destaque vermelho). | Must | Dado um produto com 3 variações de cor/tamanho, quando o usuário clica em "Ver variações", então a tabela expande exibindo as 3 linhas com SKU individual e estoque real sem recarregar a página. |
| RF-04 | 🟡 O sistema deve exigir confirmação explícita via modal (`RemoverAnuncio`) antes de remover um item de `"Meus Anúncios"`, atualizando a lista e ajustando a página atual caso a última página fique vazia. | Must | Dado um usuário na página 2 com apenas 1 item restante, quando confirma a remoção no modal, então o item é excluído e a exibição retorna automaticamente para a página 1. |
| RF-05 | 🟡 O sistema deve verificar em background/pré-ação o status do perfil (`temCpf` e dados obrigatórios de `user-authentication`) ao clicar em `"Criar Pedido"`: se incompleto, abre o modal `CompletarPerfil`; se completo, abre o modal/fluxo `CriarPedido` com o produto pré-selecionado. | Must | Dado um usuário sem CPF cadastrado que clica em "Criar Pedido", quando o sistema valida o perfil, então abre `CompletarPerfil`; após salvar CPF válido, libera automaticamente `CriarPedido` com o produto selecionado. |
| RF-06 | 🟡 O usuário deve poder criar e confirmar um pedido ao fabricante selecionando variação/SKU, quantidade desejada e dados de entrega do comprador final, gerando também opção de resumo formatado para envio via WhatsApp (conforme fluxo do `handoff.md`). | Must | Dado um produto com variação em estoque >= 1 e perfil com CPF completo, quando o usuário confirma o pedido, então o sistema registra o pedido ao fabricante, atualiza disponibilidade e disponibiliza o resumo formatado com variação, SKU e quantidade. |
| RF-07 | 🟡 O sistema deve aplicar trava de botões contra duplo clique durante todas as requisições assíncronas e aberturas de modais em `"Meus Anúncios"` (desabilitando simultaneamente botões de remover, criar pedido, buscar e limpar). | Should | Dado uma ação de remoção ou criação de pedido em andamento, quando o usuário clica repetidamente nos botões da tela, então os botões permanecem desabilitados até a conclusão ou cancelamento do modal. |
| RF-08 | 🟡 O usuário deve poder importar um item de `"Meus Anúncios"` como `InternalProduct` (`source_type = DROPSHIPPING`) com 1 clique para publicá-lo nos marketplaces conectados pelo módulo Gerenciamento. | Must | Dado um produto selecionado em "Meus Anúncios", quando o usuário clica em "Publicar nos Marketplaces", então o produto é criado/vinculado em `InternalProduct` com o custo do fabricante e redireciona para publicação unificada. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário acessa o módulo `Dropshipping > Catálogo` e visualiza os produtos disponíveis dos fabricantes.
2. O usuário adiciona os produtos de interesse à sua lista `"Meus Anúncios"`.
3. Em `"Meus Anúncios"`, o usuário expande `"Ver variações"` para conferir os SKUs e estoques disponíveis.
4. O usuário envia o produto para publicação nos marketplaces (via `Gerenciamento`) ou clica em `"Criar Pedido"` após realizar uma venda.
5. O sistema verifica o cache/status de perfil (`temCpf`): estando completo, abre o fluxo `CriarPedido` com o produto pré-selecionado.
6. O usuário escolhe a variação, quantidade e dados do pedido e confirma o envio ao fabricante.
7. Resultado: o pedido fica registrado para atendimento pelo fabricante e a operação segue sem estoque próprio do vendedor.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Trava de Perfil Incompleto (Sem CPF):**
1. O usuário clica em `"Criar Pedido"` antes de ter completado o CPF no perfil.
2. O sistema trava os botões, exibe `"Aguarde..."`, identifica `temCpf = false` e abre `CompletarPerfil`.
3. Ao concluir ou fechar o modal, o sistema destrava os botões, atualiza o cache de verificação de perfil e, se completado, prossegue para `CriarPedido`.

**Fluxo Alternativo B — Produto ou Variação Esgotada:**
1. Uma variação apresenta estoque `0` / `"Esgotado"`.
2. O sistema destaca `"Esgotado"` em vermelho na tabela de variações e bloqueia a seleção dessa variante no formulário `CriarPedido`.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | Busca e paginação em `"Meus Anúncios"` < 100ms (em memória após carga) ou < 300ms via API | Espelha a experiência de baixa latência do `handoff.md` |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Indisponibilidade impede consulta de estoque de dropshipping |
| RNF-03 | Concorrência | Validação atômica de estoque no servidor ao confirmar pedido | Evita sobrevenda quando dois lojistas pedem a última unidade ao mesmo tempo |
| RNF-04 | Responsividade | Cards e tabela expansível de variações legíveis em mobile (360px) e desktop (1440px) | Arthur consulta estoque e cria pedidos tanto no PC quanto no celular |

---

## 8. Design e Interface

**Componentes afetados:** Entrada `Dropshipping` (`/dropshipping`) no menu lateral (organizando `Catálogo de Fabricantes`, `Meus Anúncios` e `Meus Pedidos ao Fabricante`), além dos modais `RemoverAnuncio`, `CompletarPerfil` e `CriarPedido`.

**Comportamento esperado:**
Em `"Meus Anúncios"`, cada card exibe imagem, título, preço de custo, indicador de estoque agregado, link para detalhes do produto, botão toggle `"Ver variações"` (que expande/recolhe a tabela de variantes), botão `"Remover"` e botão `"Criar Pedido"` (além de `"Publicar nos Marketplaces"`). Durante operações assíncronas, os botões exibem `"Aguarde..."` e ficam desabilitados.

**Estados da UI:**
- Estado vazio (lista vazia): exibe `"Você ainda não possui anúncios na sua lista."` com botão direto para `"Explorar Catálogo de Fabricantes"`.
- Estado vazio (busca sem resultado): exibe `"Nenhum anúncio encontrado com essa busca."` com botão para limpar filtro.
- Estado de carregamento: skeleton nos cards e estado `"Aguarde..."` no botão acionado.
- Estado de erro: toast ou alerta em caso de falha na atualização do banco/estoque, destravando todos os botões para nova tentativa.
- Estado de sucesso: atualização imediata do card/paginação ou confirmação visual de pedido criado com resumo copiável para WhatsApp.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
SupplierProduct {
  id: uuid (PK)
  supplier_name: string
  title: string
  description: text
  main_image_url: text
  base_cost_price: decimal(12,2)
  has_variants: boolean
  active: boolean
  created_at: timestamp
  updated_at: timestamp
}

SupplierVariantInventory {
  id: uuid (PK)
  supplier_product_id: uuid (FK -> SupplierProduct.id)
  variant_name: string
  variant_sku: string (único)
  cost_price: decimal(12,2)
  track_quantity: boolean
  quantity: integer
  availability_status: enum ("IN_STOCK", "OUT_OF_STOCK")
}

UserSavedCatalogItem {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  supplier_product_id: uuid (FK -> SupplierProduct.id)
  created_at: timestamp
}

SupplierOrder {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  supplier_product_id: uuid (FK -> SupplierProduct.id)
  variant_id: uuid (FK -> SupplierVariantInventory.id)
  marketplace_order_ref: string (nullable)
  quantity: integer
  unit_cost: decimal(12,2)
  total_cost: decimal(12,2)
  recipient_summary: jsonb
  status: enum ("PENDING", "SENT_TO_SUPPLIER", "CONFIRMED", "SHIPPED", "CANCELLED")
  created_at: timestamp
}
```

**Migrações necessárias:** Sim — criação das tabelas `SupplierProduct`, `SupplierVariantInventory`, `UserSavedCatalogItem` e `SupplierOrder`.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| `user-authentication` (consulta `temCpf` / perfil) | Obrigatória | Bloqueia abertura do fluxo `CriarPedido` com mensagem segura orientando tentar novamente |
| `product-listing-management` (`InternalProduct`) | Obrigatória (para publicar item nos marketplaces) | Usuário ainda consegue consultar catálogo e criar pedidos manuais ao fabricante |
| Fonte de dados do Catálogo de Fabricantes (base própria ou API externa/Wix) | Obrigatória | Exibe aviso de indisponibilidade temporária de sincronização de estoque sem permitir pedido sem validação |
| Deep link WhatsApp (`wa.me`) | Opcional | Se indisponível no dispositivo, usuário ainda visualiza e copia o resumo textual do pedido criado no sistema |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: Estoque acaba entre abertura do modal e confirmação do pedido | Outro lojista consome a última unidade da variante durante o preenchimento | O sistema rejeita a transação no servidor (HTTP 409), atualiza o estoque exibido para `"Esgotado"` e informa o usuário antes de gravar o pedido. |
| EC-02: Usuário fecha o modal `CompletarPerfil` sem salvar CPF | Usuário cancela ou clica no X do modal de trava cadastral | O sistema destrava todos os botões da página, mantém a trava ativa e não abre `CriarPedido`. |
| EC-03: Timeout ou indisponibilidade da fonte externa de catálogo/estoque | Sincronização ou consulta de catálogo falha por timeout > 10s ou HTTP 5xx | O sistema exibe mensagem de erro recuperável, destrava os botões da interface e evita criar pedidos com estoque desconhecido. |
| EC-04: Remoção de item na última página da paginação | Usuário remove o único item exibido na página N (N > 1) | O sistema recalcula o total de páginas, decrementa `paginaAtual` para N - 1 e renderiza automaticamente a página anterior. |
| EC-05: Falha de permissão ou rede ao alternar favorito em `"Meus Anúncios"` | Requisição de salvar/remover falha por erro de rede ou sessão expirada | O sistema captura o erro via tratamento seguro, reverte o estado visual do botão e exibe aviso claro sem corromper a lista em memória. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória para visualizar `"Meus Anúncios"`, expandir pedidos e acionar `CriarPedido`.
- **Autorização:** Cada usuário só gerencia sua própria lista `UserSavedCatalogItem` e seus próprios pedidos `SupplierOrder`.
- **Dados sensíveis:** CPF do lojista e dados de destinatário do pedido são protegidos conforme LGPD e trafegam exclusivamente por HTTPS.
- **Auditoria:** Registrar criação de pedidos ao fabricante (usuário, SKU, quantidade, timestamp) e eventos de bloqueio/liberação da trava de CPF.

---

## 13. Plano de Rollout

- **Estratégia:** Rollout progressivo com catálogo inicial curado de fabricantes parceiros para os primeiros usuários piloto antes da abertura geral.
- **Como reverter (rollback):** Desativar criação de novos pedidos via flag (`DROPSHIPPING_ORDERS_ENABLED=false`) mantendo visualização de catálogo e pedidos anteriores.
- **Monitoramento pós-deploy:** Taxa de bloqueio por falta de CPF, taxa de falha de estoque concorrente e tempo de resposta do catálogo.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: O catálogo de fabricantes no novo sistema terá base de dados própria no milhaum ou será sincronizado via API com o catálogo existente no Wix (`StoreCatalog/Products` e `StoreCatalog/Inventory`) mencionado no `handoff.md`? | Alto | Henrique | Antes do `/reversa-plan` |
| OQ-02 | ⚠️ ABERTO: Ao confirmar `CriarPedido`, o envio ao fabricante ocorre apenas por registro interno + link WhatsApp (como no `handoff.md`) ou existe webhook/e-mail automático para o fabricante? | Médio | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Preservar trava de CPF tardia apenas antes de `CriarPedido` | Exigir CPF no cadastro inicial | Mantém onboarding leve conforme confirmado pelo usuário e reaproveita lógica consolidada no `handoff.md` |
| Carregar tabela expansível de variações por SKU dentro do card | Abrir página separada para cada produto | Permite conferência instantânea de cor/tamanho/SKU e estoque sem perder a navegação paginada |
| Integrar itens de Dropshipping a `InternalProduct` | Manter fluxos isolados sem publicação multicanal | Permite que o vendedor publique produtos de dropshipping nos mesmos marketplaces com 1 clique e acompanhe lucro na Curva ABC |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- `handoff.md` (Projeto "Meus Anúncios" e Fluxo de Vendas)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec do módulo Dropshipping |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan`)
