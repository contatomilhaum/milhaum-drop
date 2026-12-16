# Requirements: Página Individual de Produto do Catálogo de Dropshipping

> Identificador: `005-dropshipping-product-detail`
> Data: `2026-12-16`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica a **Página Individual de Produto do Catálogo de Dropshipping** do **milhaum** para pequenos e médios vendedores de comércio eletrônico (persona Arthur). A página permite que o lojista abra qualquer produto do **Catálogo de Fabricantes** ou de **Meus Favoritos** na mesma aba, com botão `"Voltar para Catálogo"`, exibindo carrossel interativo com as imagens do produto (incluindo as fotos das variações consolidadas na galeria principal), botão para baixar imagens do carrossel em tamanho original, título completo, descrição detalhada, fornecedor, preço de custo, ficha técnica/embalagem (`Marca`, `NCM` — Nomenclatura Comum do Mercosul, `Peso (kg)`, `Altura/Largura/Comprimento Embalagem (cm)`), grade de variações com `SKU` (*Stock Keeping Unit* — Unidade de Manutenção de Estoque) e estoque, além de `"Adicionar aos anúncios"` e coração para `Meus Favoritos`.

## 2. Contexto a partir do legado

> Nota: Projeto em modo greenfield sem código-fonte legado prévio e sem arquivo `.reversa/principles.md` definido; decisões ancoradas nos artefatos de especificação em `_reversa_sdd/`, nos adendos vigentes das entregas `001` a `004` em `_reversa_sdd/addenda/` e nos esclarecimentos confirmados na sessão `2026-12-16`.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/addenda/004-dropshipping-catalog.md#resumo-da-entrega` | Módulo Dropshipping entregue com Catálogo de Fabricantes, `Meus Favoritos`, sanfona `"Ver variações"`, botão principal `"Adicionar aos anúncios"` e botão de coração para favoritar/desfavoritar (`E001`). | 🟢 |
| `_reversa_sdd/sdd/dropshipping-catalog.md#8-design-e-interface` | Card de Dropshipping previa acesso à página de detalhes completos do produto além da listagem resumida em cards. | 🟢 |
| `_reversa_sdd/sdd/dropshipping-catalog.md#9-modelo-de-dados` | Entidades `SupplierProduct` (com `description`, `main_image_url`, `image_urls`, `brand`, `ncm`, `weight_kg`, dimensões de embalagem) e `SupplierVariantInventory` (com `variant_name`, `variant_sku`, `cost_price`, `quantity` e `availability_status`). | 🟢 |
| `_reversa_sdd/addenda/003-product-listing-management.md#atualização-2026-12-15` | Rótulos padronizados de embalagem (`Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)` e `Peso (kg)`). | 🟢 |
| `_reversa_sdd/personas.md#persona-1-arthur---novo-empreendedor-digital` | Vendedor que analisa o produto completo à noite antes de baixar fotos de referência ou montar anúncios nos marketplaces. | 🟡 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital | Avaliar com profundidade todas as fotos (e baixá-las em tamanho original se precisar), descrição completa, medidas de embalagem, `NCM`, custos e variações de um produto do catálogo de Dropshipping antes de favoritar ou criar um Anúncio. | Arthur navega no Catálogo de Fabricantes ou em `Meus Favoritos`, clica no título, imagem ou `"Ver detalhes"` de um produto (abrindo na mesma aba), percorre o carrossel com todas as fotos, baixa as imagens em tamanho original caso deseje, confere descrição e ficha técnica/embalagem, verifica as variações e clica em `"Adicionar aos anúncios"` ou no coração de `Meus Favoritos`, podendo retornar com `"Voltar para Catálogo"`. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Acesso autenticado e visibilidade de produtos ativos: a página individual de detalhes exibe exclusivamente produtos ativos do Catálogo de Fabricantes (`active = true`), exigindo sessão autenticada (acessível em modo `DEMO` e `ACTIVE`, mantendo a mesma regra da entrega `004-dropshipping-catalog`); produtos inexistentes ou inativos retornam estado de não encontrado sem vazar dados internos. 🟢
   - Origem no legado: `_reversa_sdd/addenda/004-dropshipping-catalog.md#impacto-por-artefato-da-extração` (`RN-05`)
   - Tipo: nova
2. **RN-02:** Galeria unificada no produto principal e fidelidade dos atributos exibidos: todas as imagens do produto — incluindo fotos associadas às variações — são mantidas e consolidadas exclusivamente na galeria principal do produto (`mainImageUrl` / `imageUrls`), sem armazenar imagens exclusivas por variação (`SupplierVariantInventory`); todos os campos do produto (`título`, `fabricante`, `SKU` base, `custo`, `descrição`, `marca`, `NCM`, `Peso (kg)`, `Altura Embalagem (cm)`, `Largura Embalagem (cm)`, `Comprimento Embalagem (cm)`) e suas variações (`Variação`, `SKU`, `Custo`, `Estoque`) são exibidos integralmente. 🟢
   - Origem no legado: `_reversa_sdd/addenda/003-product-listing-management.md#atualização-2026-12-15` e `_reversa_sdd/addenda/004-dropshipping-catalog.md#resumo-da-entrega` (refinado na sessão `2026-12-16`)
   - Tipo: alterada
3. **RN-03:** Ausência de criação direta de pedido ao fabricante na página individual: alinhado à decisão da entrega `004-dropshipping-catalog`, a página individual do produto mantém apenas as ações de curadoria (`Meus Favoritos` no botão coração), download de imagens do carrossel e criação de anúncio (`"Adicionar aos anúncios"`), sem botão de criação direta de pedido ao fabricante (que pertence ao fluxo `Vendas > Meus Pedidos`). 🟢
   - Origem no legado: `_reversa_sdd/addenda/004-dropshipping-catalog.md#resumo-da-entrega`
   - Tipo: nova
4. **RN-04:** Alternância direta de `Meus Favoritos` na página individual e retorno ao catálogo: clicar no ícone de coração dentro da página individual adiciona ou remove diretamente o produto de `Meus Favoritos` sem modal de confirmação intermediário, exibindo feedback visual imediato, mantendo o modal `RemoverAnuncioModal` apenas na aba `Meus Favoritos`; ao clicar em `"Voltar para Catálogo"`, o usuário retorna à listagem em `/dropshipping` com estado atualizado. 🟢
   - Origem no legado: `_reversa_sdd/addenda/004-dropshipping-catalog.md#atualização-2026-12-16--emenda-e001-meus-favoritos-e-inversão-dos-botões-do-card` (confirmado na sessão `2026-12-16`)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve disponibilizar acesso à página individual do produto (`/dropshipping/[id]`) a partir dos cards do Catálogo de Fabricantes e de `Meus Favoritos` (via clique na imagem, no título e em link `"Ver detalhes"`), abrindo na mesma aba do navegador e exibindo botão `"Voltar para Catálogo"` no topo para retornar a `/dropshipping`. | Must | Dado um usuário autenticado visualizando qualquer card no Catálogo de Fabricantes ou em `Meus Favoritos`, quando clica na imagem, título ou link `"Ver detalhes"`, então navega na mesma aba para `/dropshipping/[id]` e encontra o botão `"Voltar para Catálogo"` funcional. | 🟢 |
| RF-02 | O sistema deve exibir na página individual um carrossel interativo contendo todas as imagens salvas no produto (`mainImageUrl` e `imageUrls`, que concentram também as imagens das variações sem imagem exclusiva por variante), com foto ativa em destaque, setas anterior/próxima e miniaturas clicáveis para troca rápida, além de placeholder limpo quando o produto não tiver imagens. | Must | Dado um produto com `4` imagens na galeria principal, quando o usuário acessa `/dropshipping/[id]` e navega pelas setas ou miniaturas, a imagem ativa alterna instantaneamente; dado um produto sem imagens, exibe placeholder limpo sem erro visual. | 🟢 |
| RF-03 | O sistema deve exibir na página individual todas as informações descritivas e comerciais do produto: título completo, nome do fabricante, `SKU` base, preço de custo para o lojista, indicador de estoque agregado, descrição completa sem truncamento e ficha técnica com `Marca`, `NCM`, `Peso (kg)`, `Altura Embalagem (cm)`, `Largura Embalagem (cm)` e `Comprimento Embalagem (cm)` (sinalizando claramente campos opcionais vazios). | Must | Dado um produto cadastrado com descrição extensa, marca, `NCM`, peso e dimensões de embalagem, quando o usuário abre sua página individual, todas essas informações aparecem integralmente na tela sem corte de texto. | 🟢 |
| RF-04 | O sistema deve exibir na página individual a grade completa de variações do produto (quando `hasVariants = true`) sem colunas de imagem por variação, listando `Variação`, `SKU`, `Preço de Custo` individual e `Estoque` (quantidade numérica, `"Sim"` ou `"Esgotado"` em destaque vermelho para saldo `0`). | Must | Dado um produto com `3` variações sendo uma delas com estoque `0`, quando o usuário visualiza `/dropshipping/[id]`, todas as `3` linhas aparecem com `Variação`, `SKU`, `Preço de Custo` e `Estoque`, destacando `"Esgotado"` em vermelho. | 🟢 |
| RF-05 | O sistema deve disponibilizar na página individual as ações do produto com trava anti-duplo clique (`"Aguarde..."`): botão principal `"Adicionar aos anúncios"` (direcionando para `/gerenciamento/anuncios?dropshippingProductId=[id]`), botão em formato de coração para alternância direta (sem modal) em `Meus Favoritos` (preenchido vs. borda vazia, com feedback visual imediato) e botão para **baixar imagens do carrossel em tamanho original** (baixando a imagem ativa e/ou todas as imagens disponíveis da galeria). | Must | Dado um usuário na página individual de um produto com imagens, quando clica no botão de coração ele alterna imediatamente entre preenchido/vazio salvando ou removendo de `Meus Favoritos`; quando clica em baixar imagem em tamanho original, o arquivo original é baixado (ou aberto em caso de bloqueio de origem externa); quando clica em `"Adicionar aos anúncios"`, navega para criação de Anúncio pré-selecionado, sem botão de pedido direto ao fabricante. | 🟢 |
| RF-06 | O sistema deve tratar acessos a identificador inválido, inexistente ou produto inativo exibindo tela amigável de produto não encontrado (`404` semântico) com botão direto `"Voltar para Catálogo"`. | Must | Dado um usuário acessando `/dropshipping/[id]` com identificador inexistente, inválido ou de produto inativo (`active = false`), a página exibe mensagem clara de produto não encontrado e botão `"Voltar para Catálogo"` apontando para `/dropshipping`. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | A abertura da página individual de produto deve responder no `P95` (Percentil 95) em menos de `300 ms` no carregamento dos dados no servidor, evitando carregamento bloqueante de imagens secundárias do carrossel. | `_reversa_sdd/sdd/dropshipping-catalog.md#7-requisitos-não-funcionais` (`RNF-01`). | 🟡 |
| Segurança e Privacidade | A rota `/dropshipping/[id]` exige sessão autenticada (`DEMO` ou `ACTIVE`), valida o identificador `UUID` (Universally Unique Identifier — Identificador Único Universal) antes da consulta no banco, valida URLs (Uniform Resource Locator — Localizador Padrão de Recursos) de imagem contra protocolos inseguros/`SSRF` (Server-Side Request Forgery — Falsificação de Requisição do Lado do Servidor) no download/renderização e nunca expõe produtos inativos (`active = false`). | `_reversa_sdd/addenda/004-dropshipping-catalog.md#impacto-por-artefato-da-extração` e `_reversa_sdd/sdd/dropshipping-catalog.md#12-segurança-e-privacidade`. | 🟢 |
| Usabilidade e PWA | A página individual (carrossel de imagens, botão de download em tamanho original, ficha de especificações, tabela de variações e barra de ações) deve operar sem quebra de layout nem rolagem horizontal indesejada entre `360 px` e `1440 px` (pixels) em desktop e `PWA` (Progressive Web App — Aplicação Web Progressiva) móvel, mantendo trava `"Aguarde..."` durante requisições assíncronas. | `_reversa_sdd/sdd/dropshipping-catalog.md#7-requisitos-não-funcionais` (`RNF-04`). | 🟡 |
| Observabilidade | Alterações em `Meus Favoritos` disparadas a partir de `/dropshipping/[id]` reutilizam a trilha de auditoria existente (`DropshippingAuditLog` com usuário, produto, timestamp e IP anonimizado). | `_reversa_sdd/addenda/004-dropshipping-catalog.md`. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Navegação na mesma aba, carrossel de imagens, ficha completa e botão "Voltar para Catálogo" (RF-01, RF-02, RF-03, RF-04)
  Dado que Arthur está autenticado no milhaum visualizando o Catálogo de Fabricantes ou Meus Favoritos
  Quando ele clica no título, imagem ou "Ver detalhes" de um produto com 4 imagens na galeria, descrição completa, marca, NCM, medidas de embalagem e 3 variações (uma com estoque 0)
  Então a página individual abre na mesma aba exibindo o botão "Voltar para Catálogo", o carrossel interativo com as 4 imagens (setas e miniaturas), título completo, descrição integral, ficha técnica (Marca, NCM, Peso, Altura/Largura/Comprimento Embalagem) e tabela de variações destacando "Esgotado" em vermelho
  Mas quando o produto não possui imagens cadastradas
  Então a área de mídia exibe um placeholder visual limpo sem erros nem botão de download ativo

Cenário: Alternância direta de favorito, download de imagem em tamanho original e criação de anúncio (RF-05)
  Dado que Arthur está na página individual de um produto com imagens que ainda não está em Meus Favoritos
  Quando ele clica no botão de coração com preenchimento vazio
  Então os botões ficam travados com proteção anti-duplo clique, o produto é salvo em Meus Favoritos sem abrir modal de confirmação e o coração passa para preenchido com aviso visual
  E quando clica no botão para baixar imagens do carrossel em tamanho original
  Então a imagem original do carrossel (ou pacote das imagens da galeria) é baixada em tamanho original para o dispositivo
  E quando Arthur clica no botão principal "Adicionar aos anúncios"
  Então ele é direcionado para o fluxo de criação de Anúncio com o produto pré-selecionado, sem existir botão de pedido direto ao fabricante na página

Cenário: Produto inexistente, inativo ou identificador inválido (RF-06)
  Dado que Arthur está autenticado no milhaum
  Quando ele acessa a rota da página individual informando um identificador inexistente, malformado ou de produto inativo
  Então o sistema exibe estado amigável informando que o produto não está disponível e oferece o botão "Voltar para Catálogo"
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Acesso via cards na mesma aba e botão `"Voltar para Catálogo"`) | Must | Fluxo direto de navegação entre listagem e página de detalhes. |
| RF-02 (Carrossel interativo com galeria única do produto e placeholder quando vazio) | Must | Permite inspecionar todas as fotos do produto e suas variações em um único lugar. |
| RF-03 (Título completo, descrição integral e ficha técnica/embalagem completa) | Must | Exibe todos os detalhes que ficam resumidos nos cards da listagem. |
| RF-04 (Grade de variações com `SKU`, custo individual e estoque sem imagem por variação) | Must | Garante visibilidade completa das opções disponíveis antes de anunciar. |
| RF-05 (`"Adicionar aos anúncios"`, coração com alternância direta e download de imagens originais) | Must | Concentra as ações operacionais essenciais do lojista na página de detalhes. |
| RF-06 (Tratamento amigável para produto inexistente/inativo com retorno ao catálogo) | Must | Evita erro genérico ao acessar link inválido ou item desativado. |
| RNF Desempenho, Segurança/Privacidade e Usabilidade/PWA | Must | Assegura proteção de sessão, validação de URLs e responsividade de `360 px` a `1440 px`. |

## 9. Esclarecimentos

### Sessão 2026-12-16

- **Q:** Acesso e abertura da página individual (`/dropshipping/[id]`): de onde o lojista poderá abrir os detalhes e como deve ser a navegação?
  **R:** Opção `1a` — Clicando na imagem, no título ou em um link `"Ver detalhes"` nos cards de `/dropshipping` (Catálogo de Fabricantes e `Meus Favoritos`), abrindo na **mesma aba** com botão **`"Voltar para Catálogo"`** no topo.
- **Q:** Composição do carrossel de imagens quando houver fotos específicas nas variações:
  **R:** Opção `2b` (refinada) — Não salvar imagem exclusiva por variação (`SupplierVariantInventory`); as imagens de cada variação devem estar salvas junto com as imagens principais do produto (`imageUrls` / `mainImageUrl` em `SupplierProduct`), formando uma galeria unificada exibida no carrossel com setas e miniaturas.
- **Q:** Ações utilitárias na página de detalhes além de `"Adicionar aos anúncios"` e coração (`Meus Favoritos`):
  **R:** Opção `3d` — Além dos botões `"Adicionar aos anúncios"` e coração (`Meus Favoritos`), incluir botão para **baixar imagens do carrossel em tamanho original**.
- **Q:** Comportamento do botão coração ao desfavoritar dentro da página de detalhes:
  **R:** Opção `4a` — Alternância direta (sem modal) na página individual com aviso visual (`"Adicionado a Meus Favoritos"` / `"Removido de Meus Favoritos"`), mantendo o modal de confirmação `RemoverAnuncioModal` apenas quando remover pela aba `Meus Favoritos`.

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial foram esclarecidas na sessão `2026-12-16`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-16 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-16 | Esclarecimento de 4 pontos via `/reversa-clarify` (abertura na mesma aba com `"Voltar para Catálogo"`, galeria unificada sem imagem exclusiva por variação, download de imagens em tamanho original e alternância direta de favorito) e encerramento das lacunas | reversa |
