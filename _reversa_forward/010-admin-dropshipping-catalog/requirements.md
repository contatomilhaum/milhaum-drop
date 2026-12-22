# Requirements: Painel Administrador — Gestão de Produtos do Dropshipping

> Identificador: `010-admin-dropshipping-catalog`
> Data: `2026-12-22`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Esta feature adiciona a área **Produtos do Dropshipping** (`/admin/dropshipping`) ao painel **Administrador** do **milhaum**, organizada em abas que permitem a usuários com papel `ADMIN`: (1) listar, buscar, filtrar, cadastrar, editar, ativar/inativar e excluir com segurança produtos e variações do catálogo global de fabricantes (`SupplierProduct` e `SupplierVariantInventory`), incluindo galeria unificada de até `8` imagens; (2) importar e atualizar produtos em massa via planilha (`.xlsx` e `.csv`) com modelo e pré-visualização; e (3) gerenciar a lista de fornecedores/marcas e suas respectivas chaves PIX na aba **Cadastrar fornecedor**. Ela resolve a limitação atual em que o catálogo global e os fornecedores PIX só podiam ser mantidos por seed ou manipulação direta na base, reutilizando a fundação de acesso e auditoria de `009-admin-panel-users`.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração` | Documenta o sétimo módulo `admin`, o papel `UserRole` (`USER` \| `ADMIN`), as guardas server-side, a tabela `admin_audit_logs` e o grupo exclusivo **Administrador** no menu lateral. | 🟢 |
| `_reversa_sdd/domain.md#1-glossário-do-domínio` | Define **Catálogo de Fabricantes (`SupplierProduct`)** como catálogo global compartilhado entre todos os vendedores, com preço de custo base, galeria unificada e disponibilidade por variação. | 🟢 |
| `_reversa_sdd/domain.md#3-regras-de-negócio-principais` | Registra `RN-DRP-02` (galeria unificada sem imagem exclusiva por variação), `RN-DRP-01` (vendedor não cria pedido direto na tela de catálogo) e `RN-MGT-04` (importação segura de planilhas até `5 MB` com neutralização de injeção de fórmulas). | 🟢 |
| `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | Confirma o vínculo global de `SupplierProduct` com `SupplierVariantInventory`, `UserSavedCatalogItem`, `CatalogListingItem` (`DROPSHIPPING`) e, após `006`, com `SupplierOrder`. | 🟢 |
| `_reversa_sdd/code-analysis.md#24-módulo-dropshipping-srcmodulesdropshipping` | Documenta as regras de exibição de estoque (`trackQuantity`, `quantity`, `availabilityStatus`), validação de URLs seguras e `DropshippingRepository`. | 🟢 |
| `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | Confirma que `SupplierOrder` usa referência restritiva para `SupplierProduct` e `SupplierVariantInventory`, impedindo exclusão física quando existem pedidos ao fabricante vinculados. | 🟢 |
| `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#resumo-da-entrega` | Registra a tabela `supplier_brand_pix_keys` baseada na marca (`brand`) do produto de dropshipping para geração de cobrança PIX no despacho ao fabricante. | 🟢 |
| `_reversa_sdd/domain.md#3-regras-de-negócio-principais` | Confirma validação de imagens por assinatura binária real (JPG, PNG e WebP até `5 MB`) e proteção contra requisições de servidor forjadas em URLs externas. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Administrador da plataforma (`ADMIN`) | Manter o catálogo global de Dropshipping e o cadastro de fornecedores/chaves PIX atualizados, com preços de custo, estoque, imagens e disponibilidade confiáveis. | O administrador cadastra um fornecedor com chave PIX na aba **Cadastrar fornecedor**, depois adiciona produtos individualmente ou importa em massa via `.xlsx`/`.csv` com pré-visualização, e os itens ativos passam a aparecer imediatamente em `/dropshipping`. |
| Vendedor padrão (`USER`) | Consumir apenas produtos ativos no catálogo global e usar as chaves PIX configuradas ao despachar pedidos ao fabricante. | O vendedor não vê o sublink **Produtos do Dropshipping** no menu lateral; tentativas de acesso direto às páginas ou rotas administrativas são bloqueadas pelo controle de papel já vigente. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01 (Autorização administrativa exclusiva):** Todas as páginas em `/admin/dropshipping/**` e todos os endpoints administrativos do catálogo de Dropshipping, importação e fornecedores exigem sessão válida e papel `ADMIN`, redirecionando usuários comuns silenciosamente para `/` em páginas e retornando código de status do Protocolo de Transferência de Hipertexto (HTTP) `403` na Interface de Programação de Aplicações (API), com registro em auditoria. 🟢
   - Origem no legado: `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração`
   - Tipo: nova (reutiliza a regra de acesso de `009-admin-panel-users`)
2. **RN-02 (Unicidade de código de unidade de manutenção de estoque — SKU — global):** `supplierSku` deve ser único entre todos os produtos de Dropshipping, e cada `variantSku` deve ser único entre todas as variações de Dropshipping (comparação insensível a maiúsculas/minúsculas). Conflitos retornam HTTP `409` sem gravar dados parciais. 🟢
   - Origem no legado: `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido`
   - Tipo: nova (explicita na camada administrativa a restrição já existente na base)
3. **RN-03 (Galeria unificada de até 8 imagens):** Preserva `RN-DRP-02`: variações não possuem imagem própria; todas as imagens ficam na galeria do produto (`mainImageUrl` derivada da primeira imagem da lista `imageUrls`), aceitando no máximo `8` imagens válidas nos formatos JPG, PNG ou WebP até `5 MB` cada (por upload validado por assinatura binária real ou endereço seguro de imagem). 🟢
   - Origem no legado: `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-DRP-02`)
   - Tipo: mantida e aplicada ao cadastro/edição administrativa
4. **RN-04 (Regras de variação e estoque):** Quando `hasVariants` for verdadeiro, o produto deve possuir pelo menos `1` variação com nome, `variantSku`, atributos consistentes, `costPrice >= 0`, indicador `trackQuantity`, `quantity >= 0` e status `IN_STOCK` ou `OUT_OF_STOCK`. Quando `hasVariants` for falso, o estoque é controlado diretamente no produto (`trackQuantity` e `stockQuantity >= 0`). Variação com `trackQuantity = true` e `quantity = 0` é exibida como esgotada. 🟢
   - Origem no legado: `_reversa_sdd/code-analysis.md#24-módulo-dropshipping-srcmodulesdropshipping`
   - Tipo: mantida e aplicada ao cadastro/edição administrativa
5. **RN-05 (Visibilidade imediata para vendedores e preservação de snapshots históricos):** Somente produtos com `active = true` aparecem no catálogo público de `/dropshipping` e nos favoritos ativos dos vendedores. Alterações de custo ou estoque em produto ou variação valem para novas visualizações e novos pedidos, sem modificar snapshots financeiros já gravados em vendas e pedidos ao fabricante anteriores. 🟢
   - Origem no legado: `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração`
   - Tipo: nova
6. **RN-06 (Exclusão física restrita a produtos sem vínculos):** Um produto de Dropshipping somente pode ser excluído fisicamente quando possuir `0` pedidos ao fabricante (`SupplierOrder`), `0` itens de anúncio (`CatalogListingItem`) e `0` favoritos (`UserSavedCatalogItem`) vinculados. Caso exista qualquer vínculo (pedido, anúncio ou favorito), a exclusão física deve ser bloqueada com HTTP `409` e o sistema deve orientar o administrador a **inativar** o produto (`active = false`). Variações vinculadas a pedidos também não podem ser removidas fisicamente, podendo ser marcadas como `OUT_OF_STOCK`. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `1b`) + `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração`
   - Tipo: nova
7. **RN-07 (Auditoria obrigatória de mutações do catálogo e fornecedores):** Toda criação, edição, ativação/inativação, exclusão, upload de imagem, importação em massa de produtos e alteração de fornecedor/chave PIX deve registrar evento imutável em auditoria administrativa contendo identificador do administrador executor, identificador do registro alvo (quando aplicável), tipo de evento, resumo dos campos alterados (sem expor chaves PIX completas no log de metadados — apenas versão mascarada/indicador) e endereço de protocolo de internet (IP) anonimizado. 🟢
   - Origem no legado: `_reversa_sdd/addenda/009-admin-panel-users.md#impacto-por-artefato-da-extração`
   - Tipo: nova
8. **RN-08 (Cadastro de fornecedores com chave PIX única por chave normalizada):** Na aba **Cadastrar fornecedor**, cada registro armazena nome do fornecedor/marca (`brandName`), identificador normalizado (`brandKey` derivado de `brandName` em minúsculas sem acentos/espaços extras, único na base), chave PIX (`pixKey`), nome do recebedor (`merchantName`), cidade do recebedor (`merchantCity`) e status `active`. Não é permitido duplicar `brandKey` (HTTP `409`). Alterações refletem imediatamente em novas cobranças PIX geradas no despacho ao fabricante. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `2d`) + `_reversa_sdd/addenda/007-sales-manual-variants-and-supplier-pix.md#resumo-da-entrega`
   - Tipo: nova
9. **RN-09 (Importação em massa segura com pré-visualização):** Planilhas `.xlsx` e `.csv` até `5 MB` passam obrigatoriamente por etapa de pré-visualização antes da gravação, neutralizando injeção de fórmulas (`=`, `+`, `-`, `@`), validando campos obrigatórios, números positivos/não negativos e SKUs pais/variações, e reportando erros linha a linha. A confirmação persiste apenas quando não houver linhas inválidas selecionadas, executando criação ou atualização idempotente por `supplierSku` / `variantSku` (sem apagar variações existentes vinculadas a pedidos). 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22` (opção `3b`) + `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-MGT-04`)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O menu lateral do grupo **Administrador** (visível somente para `ADMIN`) deve exibir o sublink **Produtos do Dropshipping** apontando para `/admin/dropshipping`, com abas internas **Catálogo**, **Importar planilha** e **Cadastrar fornecedor**, e o card correspondente em `/admin` deve ficar ativo. | Must | Usuário `USER` não vê o link e é redirecionado silenciosamente para `/` ao acessar `/admin/dropshipping`; usuário `ADMIN` alterna livremente entre as `3` abas. | 🟢 |
| RF-02 | A aba **Catálogo** (`/admin/dropshipping`) deve listar produtos do catálogo global com paginação, busca textual (por título, fornecedor, marca ou SKU de produto/variação) e filtros combináveis por status (`TODOS`, `ATIVOS`, `INATIVOS`) e disponibilidade (`TODOS`, `EM_ESTOQUE`, `ESGOTADOS`). | Must | Busca aceita `0` a `120` caracteres sem diferenciar maiúsculas/minúsculas; paginação exibe `20` itens por página por padrão (opções `10`, `20`, `50`); exibe contagem de pedidos, anúncios e favoritos vinculados por produto; estado vazio oferece ação para limpar filtros. | 🟢 |
| RF-03 | O administrador deve poder cadastrar um novo produto de Dropshipping com dados gerais (fornecedor — selecionável da lista cadastrada ou digitado —, `supplierSku`, título, descrição até `5.000` caracteres, marca, Nomenclatura Comum do Mercosul — NCM —, peso, dimensões, custo base, status `active`), galeria de imagens e estoque simples ou múltiplas variações. | Must | Formulário valida obrigatoriedade, limites numéricos não negativos, unicidade de SKUs (`409` em duplicidade) e persiste produto + variações em transação única; produto ativo aparece imediatamente em `/dropshipping`. | 🟢 |
| RF-04 | O administrador deve poder fazer upload de imagens (JPG, PNG ou WebP até `5 MB` cada, limite de `8` por produto), reordenar a galeria (definindo a primeira como imagem principal) e remover imagens antes de salvar. | Must | Arquivos inválidos ou acima de `5 MB` são rejeitados com HTTP `400` e mensagem clara; validação confia na assinatura binária real do arquivo; mais de `8` imagens é bloqueado com mensagem explícita. | 🟢 |
| RF-05 | O administrador deve poder editar qualquer produto de Dropshipping existente, incluindo atualização de preços de custo, estoque, status, marca, descrição, galeria e adição/edição de variações. | Must | Alterações persistem atomicamente sem perder vínculos existentes das variações mantidas (preservando os identificadores das variações que não foram removidas) e geram evento de auditoria. | 🟢 |
| RF-06 | O administrador deve poder alternar rapidamente o status de um produto entre ativo (`active = true`) e inativo (`active = false`) diretamente na listagem ou no detalhe. | Must | Produto inativado deixa de aparecer para vendedores em `/dropshipping` e mantém histórico de pedidos, anúncios e favoritos intacto; reativar o torna visível novamente. | 🟢 |
| RF-07 | O administrador deve poder excluir um produto de Dropshipping com confirmação explícita e verificação prévia de vínculos (`SupplierOrder`, `CatalogListingItem` e `UserSavedCatalogItem`). | Must | Se houver qualquer pedido ao fabricante, anúncio ou favorito vinculado (`> 0`), o sistema bloqueia a exclusão física com HTTP `409` exibindo as contagens exatas e oferece o botão **Inativar produto**; quando as `3` contagens forem `0`, permite exclusão definitiva e registra auditoria. | 🟢 |
| RF-08 | O administrador deve poder visualizar quantos pedidos ao fabricante, anúncios de vendedores e favoritos dependem de cada produto antes de inativar ou excluir. | Should | A listagem e o modal de confirmação exibem as `3` contagens reais (`0` quando não houver vínculos). | 🟢 |
| RF-09 | A aba **Cadastrar fornecedor** deve permitir listar, cadastrar, editar e ativar/inativar fornecedores/marcas com nome (`brandName`), chave PIX (`pixKey`), nome do recebedor (`merchantName`) e cidade do recebedor (`merchantCity`). | Must | Criação normaliza `brandKey` automaticamente, rejeita duplicidade com HTTP `409`, valida campos obrigatórios e máximos (`brandName`/`brandKey <= 120`, `pixKey <= 140`, `merchantName <= 60`, `merchantCity <= 40`), grava auditoria sem expor a chave PIX inteira no log e integra imediatamente com o seletor de fornecedor/marca e com o fluxo de geração de PIX do módulo de Vendas. | 🟢 |
| RF-10 | A aba **Importar planilha** deve oferecer download de modelo `.xlsx` e `.csv`, upload de planilha até `5 MB`, pré-visualização com classificação por linha (`CRIAR`, `ATUALIZAR`, `ERRO`) e confirmação transacional de importação em massa. | Must | Planilha inválida, acima de `5 MB` ou com fórmulas maliciosas é rejeitada ou neutralizada; linhas com erro exibem motivo claro e impedem gravação daquela linha (ou exigem correção); confirmação cria novos produtos/variações ou atualiza existentes por `supplierSku`/`variantSku` em transação única e registra resumo em auditoria. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Segurança | Verificações de papel `ADMIN` executadas exclusivamente no servidor em todas as páginas e endpoints administrativos, reutilizando as guardas de `009-admin-panel-users`. | Evita acesso não autorizado ao catálogo global e às chaves PIX (`RN-01`). | 🟢 |
| Segurança | Upload de imagem valida assinatura binária real (JPG/PNG/WebP até `5 MB`) e bloqueia endereços externos inseguros antes de gravar no armazenamento. | Consistência com `_reversa_sdd/domain.md#3-regras-de-negócio-principais`. | 🟢 |
| Segurança | Importação `.xlsx`/`.csv` respeita limite de `5 MB` e neutraliza células com risco de injeção de fórmulas (`=`, `+`, `-`, `@`). | Consistência com `RN-MGT-04` em `_reversa_sdd/domain.md#3-regras-de-negócio-principais`. | 🟢 |
| Desempenho | Listagem administrativa paginada com busca e filtros deve responder em até `500 ms` no percentil 95 (`p95`) para bases de até `2.000` produtos de fornecedor. | Garante uso fluido mesmo com crescimento do catálogo. | 🟡 |
| Confiabilidade | Cadastro, edição com variações, exclusão e confirmação de importação em massa devem executar em transação única para evitar produtos órfãos ou gravações parciais. | Preserva integridade referencial entre produtos, anúncios e pedidos. | 🟢 |
| Usabilidade | Interface responsiva de `360 px` (celular) até `1280 px+` (desktop), com abas acessíveis, formulário organizado por seções claras e confirmações navegáveis por teclado. | Aderência ao uso como Aplicativo Web Progressivo (PWA) do **milhaum**. | 🟢 |
| Observabilidade | Toda mutação administrativa de produto/variação, fornecedor/chave PIX, importação e tentativa negada devem ser gravadas em log estruturado de auditoria com IP anonimizado e data/hora em Tempo Universal Coordenado (UTC), sem gravar chave PIX completa nos metadados. | Rastreabilidade alinhada a `009-admin-panel-users`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Bloqueio de acesso para usuário não administrador (RF-01, RN-01)
  Dado que um usuário autenticado possui role igual a "USER"
  Quando ele acessa "/admin/dropshipping" ou envia requisição para a API administrativa de produtos de Dropshipping
  Então a página redireciona silenciosamente para "/" e a API retorna HTTP 403 com registro em auditoria

Cenário: Listagem com busca, filtros e estado vazio (RF-02)
  Dado que existem produtos ativos, inativos e esgotados no catálogo global
  Quando o administrador busca um termo inexistente combinando filtros "INATIVOS" e "ESGOTADOS"
  Então o sistema exibe estado vazio informativo com ação para limpar filtros

Cenário: Cadastro de produto de Dropshipping com variações (RF-03, RN-04)
  Dado que o administrador está autenticado em "/admin/dropshipping"
  Quando ele cadastra um produto ativo com SKU único "DRP-NOVO-001", custo base R$ 45,00 e 2 variações válidas
  Então o produto e as 2 variações são gravados em transação única, a auditoria registra a criação e o produto fica visível em "/dropshipping"

Cenário: Rejeição de SKU duplicado no cadastro (RF-03, RN-02)
  Dado que já existe um produto com SKU "DRP-EXIST-001"
  Quando o administrador tenta cadastrar outro produto com SKU "drp-exist-001"
  Então o sistema recusa com HTTP 409 e mensagem clara sem criar registro parcial

Cenário: Upload válido e bloqueio de limite de imagens (RF-04, RN-03)
  Dado que o administrador está editando um produto já com 8 imagens na galeria
  Quando ele tenta adicionar uma 9ª imagem ou envia um arquivo maior que 5 MB
  Então o sistema rejeita a operação com HTTP 400 e mensagem explicativa

Cenário: Edição preservando identificadores de variações existentes (RF-05, RN-05)
  Dado que um produto possui uma variação já vinculada a pedidos anteriores
  Quando o administrador altera o título e o custo dessa variação
  Então o identificador da variação é mantido, o novo custo vale para consultas futuras e snapshots de pedidos anteriores permanecem inalterados

Cenário: Inativação rápida oculta produto do catálogo do vendedor (RF-06)
  Dado que um produto ativo aparece em "/dropshipping"
  Quando o administrador inativa o produto em "/admin/dropshipping"
  Então o produto deixa de aparecer em "/dropshipping" e continua listado em "/admin/dropshipping" sob o filtro "INATIVOS"

Cenário: Bloqueio de exclusão física quando há pedido, anúncio ou favorito vinculado (RF-07, RF-08, RN-06)
  Dado que um produto possui 0 pedidos ao fabricante, 1 anúncio vinculado e 2 favoritos
  Quando o administrador aciona a exclusão definitiva desse produto
  Então o sistema bloqueia a remoção física com HTTP 409, exibe as contagens exatas e oferece inativar o produto

Cenário: Exclusão física permitida quando não há vínculos (RF-07, RN-06)
  Dado que um produto possui 0 pedidos ao fabricante, 0 anúncios vinculados e 0 favoritos
  Quando o administrador confirma a exclusão definitiva do produto
  Então o produto é removido do catálogo e um evento de auditoria é gravado

Cenário: Cadastro e proteção contra duplicidade na aba Cadastrar fornecedor (RF-09, RN-08)
  Dado que o administrador acessa a aba "Cadastrar fornecedor"
  Quando ele cadastra "Marca Alpha" com chave PIX, nome e cidade do recebedor e depois tenta cadastrar "marca alpha" novamente
  Então o primeiro cadastro é salvo com sucesso e auditado sem expor a chave PIX completa no log, e o segundo é recusado com HTTP 409

Cenário: Importação em massa com pré-visualização e confirmação (RF-10, RN-09)
  Dado que o administrador baixa o modelo e envia uma planilha válida contendo 2 produtos novos e 1 linha com SKU inválido
  Quando ele executa a pré-visualização e corrige a linha inválida
  Então o sistema classifica corretamente criação/atualização/erro, neutraliza fórmulas inseguras e grava todos os itens válidos atomicamente na confirmação
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Integra a nova área e suas 3 abas ao menu exclusivo de administradores. |
| RF-02 | Must | Permite localizar e auditar produtos antes de editar, inativar ou excluir. |
| RF-03 | Must | Atende diretamente ao pedido de cadastro de produtos de Dropshipping. |
| RF-04 | Must | Produtos de Dropshipping dependem de galeria unificada de imagens válidas. |
| RF-05 | Must | Necessário para manter preços de custo, estoque e descrições atualizados. |
| RF-06 | Must | Alternativa segura obrigatória para tirar produtos vinculados de linha. |
| RF-07 | Must | Atende ao pedido de exclusão com bloqueio estrito quando houver vínculos. |
| RF-08 | Should | Dá visibilidade clara de impacto antes de inativar ou excluir um item. |
| RF-09 | Must | Solicitado explicitamente na sessão de esclarecimentos (aba **Cadastrar fornecedor** com chaves PIX). |
| RF-10 | Must | Solicitado explicitamente na sessão de esclarecimentos (importação em massa `.xlsx`/`.csv`). |
| RNF de segurança e integridade transacional | Must | Protege catálogo global, chaves PIX e histórico de pedidos/anúncios. |
| RNF de desempenho (`p95 <= 500 ms`) | Should | Garante agilidade operacional conforme o catálogo cresce. |

## 9. Esclarecimentos

### Sessão 2026-12-22

- **Q:** Quando o administrador tentar excluir um produto que não possui pedidos ao fabricante, mas possui anúncios ou favoritos de vendedores vinculados, o que deve acontecer?
  **R:** Opção **b** — Bloquear exclusão física e permitir apenas **inativar** (`active = false`) sempre que houver qualquer pedido, anúncio ou favorito vinculado. Exclusão física permitida somente quando as `3` contagens forem `0`.
- **Q:** A gestão de chaves PIX por marca (`SupplierBrandPixKey`, usada no despacho ao fabricante) deve entrar nesta feature?
  **R:** Opção **d** — Sim, incluir uma aba **Cadastrar fornecedor** dentro de `/admin/dropshipping` para criar e gerenciar a lista de fornecedores com as respectivas chaves PIX.
- **Q:** Qual o escopo de entrada de dados para cadastro e atualização de produtos do Dropshipping nesta entrega?
  **R:** Opção **b** — Cadastro/edição individual via formulário **e** importação em massa por planilha (`.xlsx` / `.csv`) com modelo e pré-visualização.

## 10. Lacunas

> Nenhuma lacuna em aberto após a sessão de esclarecimentos de `2026-12-22`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-requirements` como segunda fatia do painel Administrador | reversa |
| 2026-12-22 | Esclarecimentos integrados por `/reversa-clarify` (exclusão física só sem vínculos, aba **Cadastrar fornecedor** com chaves PIX e importação em massa `.xlsx`/`.csv` com pré-visualização) | reversa |
