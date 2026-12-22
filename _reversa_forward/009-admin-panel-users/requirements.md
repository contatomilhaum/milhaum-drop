# Requirements: Painel Administrador — Fundação de Acesso e Gestão de Usuários

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Esta feature entrega a fundação do painel **Administrador** do **milhaum**, introduzindo Controle de Acesso Baseado em Papéis (RBAC) com os papéis `USER` (vendedor padrão) e `ADMIN` (administrador), exibindo um link exclusivo **Administrador** no menu lateral apenas para usuários administradores, e implementando a área de **Gestão de Usuários** (listagem, busca, filtros, detalhe com dados pessoais mascarados e revelação auditada, promoção ou rebaixamento do nível de assinatura `DEMO`/`ACTIVE` e alteração de papel `USER`/`ADMIN`), além de comando manual único de linha de comando para provisionamento do primeiro administrador. Ela resolve a lacuna do legado que impede gerenciar assinaturas e contas pela interface. Para manter entregas seguras e independentes, a gestão de produtos do Dropshipping (`010-admin-dropshipping-catalog`) e a gestão de pedidos para fabricantes (`011-admin-supplier-orders`) ficam separadas em features subsequentes que reutilizam esta mesma fundação de acesso e navegação.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada` | Define que o sistema adota isolamento por proprietário (`userId`) combinado ao nível de assinatura (`DEMO` ou `ACTIVE`), sem papéis administrativos multiusuário na versão extraída. | 🟢 |
| `_reversa_sdd/domain.md#5-lacunas-e-pontos-pendentes-lacuna` | Aponta a ausência de fluxo para promover um usuário de `DEMO` para `ACTIVE`, mencionando checkout ou painel administrativo como caminho pendente. | 🔴 |
| `_reversa_sdd/gaps.md` | Confirma como primeira lacuna aberta a inexistência de fluxo para promover `AccessTier` de `DEMO` para `ACTIVE` por assinatura ou painel administrativo. | 🔴 |
| `_reversa_sdd/domain.md#3-regras-de-negócio-principais` | Registra `RN-AUTH-01` (todo usuário inicia em `DEMO`), `RN-AUTH-04` (sessão deslizante de 30 dias) e `RN-AUTH-05` (Cadastro de Pessoas Físicas — CPF — único e completude de perfil). | 🟢 |
| `_reversa_sdd/architecture.md#1-stack-tecnológica-e-topologia` | Descreve a arquitetura modular em camadas com apresentação protegida por verificação de sessão, módulos de domínio isolados e auditoria por domínio. | 🟢 |
| `_reversa_sdd/architecture.md#2-diagrama-entidade-relacionamento-erd-embutido` | Apresenta `User` como entidade central relacionada a sessões, auditorias, lojas conectadas, produtos, anúncios e favoritos. | 🟢 |
| `_reversa_sdd/code-analysis.md#21-módulo-auth-srcmodulesauth` | Documenta os serviços de autenticação, gestão de sessões, perfil e proteção de rotas de página e de Interface de Programação de Aplicações (API). | 🟢 |
| `_reversa_sdd/addenda/006-sales-abc-orders.md#impacto-por-artefato-da-extração` | Confirma que operações reais de despacho ao fabricante exigem conta `ACTIVE` e perfil completo com CPF. | 🟢 |
| `_reversa_sdd/addenda/008-analytics-dashboard.md#impacto-por-artefato-da-extração` | Confirma o padrão vigente de sublinks no menu lateral e o registro de auditoria sem dados pessoais identificáveis (PII) para operações administrativas e analíticas. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Administrador da plataforma (`ADMIN`) | Operar contas de vendedores, liberar ou reverter o acesso `ACTIVE` e manter a governança de outros administradores com segurança. | O administrador abre o link exclusivo **Administrador** no menu lateral, busca um vendedor por nome ou e-mail, consulta seus dados de conta (com PII mascarada por padrão), promove o nível de acesso de `DEMO` para `ACTIVE` e registra a justificativa da alteração. |
| Vendedor padrão (`USER`, `DEMO` ou `ACTIVE`) | Utilizar normalmente os módulos de vendedor sem visualizar nem acessar recursos administrativos. | O vendedor acessa o aplicativo e não vê o item **Administrador** no menu lateral; se tentar abrir diretamente `/admin` ou `/admin/usuarios`, é redirecionado silenciosamente para o Painel (`/`), e se chamar uma rota administrativa da API, recebe bloqueio imediato. |
| Visitante não autenticado | Acessar apenas páginas públicas de autenticação. | O visitante tenta abrir `/admin` ou uma rota administrativa e é redirecionado ao login (ou recebe resposta de não autenticado na API). |
| Operador de implantação | Provisionar o primeiro administrador em ambiente de produção ou desenvolvimento sem depender de variável automática no login. | O operador executa um comando manual único de linha de comando informando o e-mail de uma conta existente para promovê-la a `ADMIN`, com registro de auditoria. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01 (Papel de usuário e valor padrão):** Cada usuário (`User`) passa a possuir um papel de acesso (`role`) com valores permitidos `USER` ou `ADMIN`. Todo usuário criado por cadastro local, login social ou registro já existente antes desta evolução recebe o valor padrão `USER`. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`
   - Tipo: alterada (amplia o modelo de acesso que antes possuía apenas isolamento por `userId` e `AccessTier`)
2. **RN-02 (Preservação de `RN-AUTH-01` para nível de assinatura):** A criação de novas contas continua iniciando com `accessTier = "DEMO"`, independentemente do papel inicial; a promoção para `ACTIVE` ocorre por ação explícita do administrador (nesta feature) ou por fluxo futuro de cobrança. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#3-regras-de-negócio-principais` (`RN-AUTH-01`)
   - Tipo: mantida com extensão de gestão administrativa
3. **RN-03 (Visibilidade exclusiva no menu lateral e autorização dupla):** O link **Administrador** (e seus futuros sublinks) é exibido no menu lateral desktop e móvel somente quando o usuário autenticado possui papel `ADMIN`. Independentemente da interface, toda página e toda operação administrativa da API deve validar no servidor tanto a autenticação quanto o papel `ADMIN`: ausência de sessão redireciona para `/login` em páginas e retorna código de status do Protocolo de Transferência de Hipertexto (HTTP) `401` na API; usuário autenticado com papel `USER` é redirecionado silenciosamente para `/` em páginas e recebe HTTP `403` na API, registrando auditoria nos dois casos. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`
   - Tipo: nova
4. **RN-04 (Proteção do último administrador e contra auto-rebaixamento):** Um administrador não pode remover o próprio papel `ADMIN`, e o sistema deve impedir de forma transacional qualquer operação que reduza para `0` a quantidade total de usuários com papel `ADMIN` na plataforma. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`
   - Tipo: nova
5. **RN-05 (Auditoria obrigatória de ações administrativas):** Toda operação administrativa de alteração (mudança de `accessTier`, mudança de `role`, promoção via comando manual de linha de comando), toda revelação de dados pessoais sensíveis e toda tentativa negada por falta de privilégio deve gerar um registro de auditoria imutável contendo identificador do administrador executor (quando autenticado), identificador do usuário alvo, tipo de evento, valor anterior e novo valor dos campos alterados (sem senhas, tokens ou valores brutos de PII), justificativa opcional e endereço de protocolo de internet (IP) anonimizado. 🟢
   - Origem no legado: `_reversa_sdd/addenda/008-analytics-dashboard.md#impacto-por-artefato-da-extração`
   - Tipo: nova
6. **RN-06 (Independência entre `role` e `accessTier`):** Um usuário pode possuir papel `ADMIN` tanto em nível `DEMO` quanto `ACTIVE`; alterar `role` não altera automaticamente `accessTier` e vice-versa. 🟡
   - Origem no legado: `_reversa_sdd/domain.md#4-modelo-de-acesso-matriz-simplificada`
   - Tipo: nova
7. **RN-07 (Escopo modular da área administrativa):** A seção **Administrador** é estruturada desde já como área expansível para receber as features separadas `010-admin-dropshipping-catalog` (Produtos do Dropshipping) e `011-admin-supplier-orders` (Pedidos para Fabricantes), sem implementar essas duas áreas nesta entrega nem bloquear a navegação de **Usuários**. 🟢
   - Origem no legado: pedido do usuário na criação da feature `009-admin-panel-users`
   - Tipo: nova
8. **RN-08 (Provisionamento manual do primeiro administrador):** O sistema não deve possuir variável de ambiente que promova automaticamente contas a `ADMIN` durante cadastro ou login. A promoção inicial do primeiro administrador (em produção ou desenvolvimento) deve ocorrer exclusivamente por comando manual único de linha de comando executado sobre uma conta já cadastrada. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22`
   - Tipo: nova
9. **RN-09 (Privacidade e revelação auditada de dados pessoais):** CPF, telefone, data de nascimento e endereço completo não devem aparecer na listagem de usuários. Na visão de detalhe, esses campos devem ser retornados e exibidos mascarados por padrão; os valores integrais somente são entregues e exibidos após acionamento explícito do botão **Revelar dados**, com gravação obrigatória do evento de acesso na auditoria. 🟢
   - Origem no legado: decisão da sessão de esclarecimentos de `2026-12-22`
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve atribuir o papel `USER` ou `ADMIN` a toda conta de usuário, inicializando contas novas e preexistentes como `USER`. | Must | Contas novas criadas por cadastro local ou login social recebem `role = USER` e `accessTier = DEMO`; contas existentes antes da migração permanecem acessíveis com `role = USER` sem perda de dados. | 🟢 |
| RF-02 | O menu lateral (desktop e móvel) deve exibir o item **Administrador** (com sublink **Usuários** apontando para `/admin/usuarios`) exclusivamente para usuários com papel `ADMIN`. | Must | Para usuário `USER`, o elemento **Administrador** não é renderizado no menu desktop nem no menu móvel; para usuário `ADMIN`, o item aparece com destaque ativo nas rotas `/admin/**`. | 🟢 |
| RF-03 | As páginas em `/admin/**` e os endpoints administrativos da API devem bloquear acessos sem sessão válida ou sem papel `ADMIN`. | Must | Visitante sem sessão recebe redirecionamento para `/login` em páginas e HTTP `401` na API; usuário `USER` autenticado é redirecionado silenciosamente para `/` em páginas e recebe HTTP `403` na API, registrando a tentativa negada em auditoria em ambos os casos. | 🟢 |
| RF-04 | O painel **Administrador** deve oferecer uma página inicial `/admin` apresentando o resumo básico de usuários (total de contas, contas `ACTIVE`, contas `DEMO` e contas `ADMIN`) e atalho para **Usuários**. | Should | Os 4 contadores exibem valores inteiros não negativos consistentes com a base de usuários no carregamento; com apenas `1` usuário cadastrado, todos os contadores refletem exatamente esse registro. | 🟡 |
| RF-05 | A tela **Gestão de Usuários** (`/admin/usuarios`) deve listar usuários com paginação, busca textual por nome ou e-mail e filtros combináveis por `accessTier` (`TODOS`, `DEMO`, `ACTIVE`) e `role` (`TODOS`, `USER`, `ADMIN`), sem exibir CPF, telefone, data de nascimento ou endereço. | Must | A busca aceita entre `0` e `120` caracteres e é insensível a maiúsculas/minúsculas; a paginação exibe `20` itens por padrão (opções `10`, `20` e `50`); nenhum campo de PII sensível é retornado pela listagem; quando não houver resultados, exibe estado vazio informativo com botão para limpar filtros. | 🟢 |
| RF-06 | A tela **Gestão de Usuários** deve permitir abrir o detalhe de um usuário exibindo dados de identificação, método de login (senha e/ou Google), status de completude do perfil (`profileCompleted` e `temCpf`), datas de criação/atualização, contagens resumidas (lojas conectadas, anúncios e pedidos ao fabricante) e os campos de PII (CPF, telefone, data de nascimento e endereço) mascarados por padrão. | Must | Selecionar qualquer usuário na lista carrega seus detalhes e contagens reais (`0` quando não houver vínculos), retornando os valores de PII mascarados (ex.: `***.***.***-00`, `(**) *****-0000`, `**/**/****`, endereço resumido/mascarado) e nunca retornando hash de senha, tokens de sessão ou tokens de marketplace. | 🟢 |
| RF-07 | O administrador deve poder alterar o nível de assinatura (`accessTier`) de qualquer usuário entre `DEMO` e `ACTIVE`, informando justificativa opcional (até `300` caracteres). | Must | A atualização persiste imediatamente, reflete na próxima validação de sessão do usuário alvo (liberando ou bloqueando operações que exigem `ACTIVE`) e grava evento de auditoria com estado anterior, novo estado e justificativa. | 🟢 |
| RF-08 | O administrador deve poder alterar o papel (`role`) de outro usuário entre `USER` e `ADMIN`, com confirmação explícita e proteção transacional contra auto-rebaixamento e contra deixar `0` administradores na plataforma. | Must | Promover `USER` para `ADMIN` passa a exibir o menu **Administrador** ao usuário alvo; tentar rebaixar a si mesmo ou o último `ADMIN` retorna HTTP `409` com mensagem clara e mantém o papel inalterado. | 🟢 |
| RF-09 | Revogação forçada de sessões ativas de usuário alvo *(fora de escopo nesta entrega)*. | Won't | Removido do escopo da feature `009-admin-panel-users` na sessão de esclarecimentos de `2026-12-22`; poderá ser avaliado em feature futura. | 🟢 |
| RF-10 | O sistema deve disponibilizar um comando manual único de linha de comando para promover um usuário existente ao papel `ADMIN` a partir de seu e-mail normalizado. | Must | Quando executado com um e-mail existente com papel `USER`, atualiza `role` para `ADMIN` e registra evento de auditoria com origem de linha de comando; quando o usuário já for `ADMIN`, encerra com sucesso de forma idempotente sem duplicar alterações; quando o e-mail não existir, falha com código de saída diferente de `0` e mensagem clara. | 🟢 |
| RF-11 | Na visão de detalhe de usuário, o administrador deve dispor do botão **Revelar dados** para solicitar e exibir os valores integrais de CPF, telefone, data de nascimento e endereço do usuário alvo, gravando evento obrigatório na auditoria. | Must | Antes do clique, apenas dados mascarados estão presentes na resposta e na interface; após o clique autorizado de um `ADMIN`, os valores completos são exibidos para o usuário alvo e um registro de auditoria sem os valores brutos de PII é persistido com identificador do administrador, usuário alvo e data/hora UTC. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Segurança | Todas as verificações de papel `ADMIN` devem ser executadas no servidor usando o registro atual do usuário na sessão validada, nunca confiando em parâmetros de cliente ou cache local. | Evita escalação de privilégio e revoga acesso imediatamente após rebaixamento de papel (`RN-03`). | 🟢 |
| Segurança | Respostas da API administrativa jamais devem expor `passwordHash`, `googleSub`, tokens de sessão, tokens de recuperação de senha ou credenciais cifradas de marketplaces; respostas de listagem e detalhe padrão não devem expor valores brutos de CPF, telefone, data de nascimento ou endereço. | Prática consolidada de minimização de dados e Lei Geral de Proteção de Dados Pessoais (LGPD), reforçada pela decisão `RN-09`. | 🟢 |
| Segurança | Alterações de `role` devem executar em transação isolada verificando a contagem de administradores para evitar condição de corrida quando dois administradores rebaixarem contas simultaneamente. | Garante invariante de pelo menos `1` administrador ativo (`RN-04`). | 🟢 |
| Segurança | Nenhuma variável de ambiente deve conceder papel `ADMIN` automaticamente em fluxos de cadastro ou login. | Garante menor superfície de risco conforme decisão `RN-08`. | 🟢 |
| Desempenho | A listagem paginada de usuários com filtros deve responder em até `500 ms` no percentil 95 (`p95`) para bases de até `10.000` usuários, utilizando índices sobre `email`, `role` e `accessTier`. | Garante fluidez operacional do painel mesmo com crescimento da base. | 🟡 |
| Observabilidade | Todo evento de alteração administrativa, revelação de dados pessoais e negação de acesso deve ser gravado em log estruturado de auditoria com IP anonimizado e carimbo de data/hora em Tempo Universal Coordenado (UTC), sem registrar valores brutos de PII. | Rastreabilidade compatível com o padrão auditado em `_reversa_sdd/addenda/008-analytics-dashboard.md`. | 🟢 |
| Usabilidade | A interface de **Administrador** e **Gestão de Usuários** deve funcionar em telas a partir de `360 px` (celular) até desktop largo (`1280 px+`), usando tabela responsiva ou cartões em tela estreita e confirmações acessíveis por teclado. | Compatibilidade com o uso como Aplicativo Web Progressivo (PWA) definido para o **milhaum**. | 🟢 |
| Confiabilidade | Ação de alteração enviada com dados inválidos ou em estado conflitante (por exemplo, tentativa de rebaixamento concorrente) deve falhar de forma limpa sem deixar o usuário em estado parcial nem duplicar registros de auditoria. | Preserva consistência de dados e integridade da trilha de auditoria. | 🟢 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Atribuição padrão de papel em novo cadastro (RF-01)
  Dado que um visitante realiza cadastro válido na plataforma
  Quando a conta é criada
  Então o sistema grava role igual a "USER" e accessTier igual a "DEMO"

Cenário: Exibição exclusiva do link Administrador para usuário ADMIN (RF-02)
  Dado que um usuário autenticado possui role igual a "ADMIN"
  Quando ele carrega o menu lateral no desktop ou no celular
  Então o link "Administrador" e o sublink "Usuários" são exibidos

Cenário: Ocultação do link Administrador para usuário comum (RF-02)
  Dado que um usuário autenticado possui role igual a "USER"
  Quando ele carrega o menu lateral no desktop ou no celular
  Então nenhum link ou sublink de "Administrador" é exibido

Cenário: Redirecionamento silencioso de página para usuário comum (RF-03)
  Dado que um usuário autenticado possui role igual a "USER"
  Quando ele acessa diretamente "/admin" ou "/admin/usuarios" no navegador
  Então o sistema redireciona silenciosamente para "/" e registra a tentativa negada em auditoria

Cenário: Bloqueio de acesso direto na API por visitante ou usuário comum (RF-03)
  Dado que um usuário autenticado possui role igual a "USER"
  Quando ele envia requisição para a API administrativa de listagem de usuários
  Então o sistema retorna HTTP 403 e registra a tentativa negada em auditoria

Cenário: Visão inicial do painel Administrador com contadores (RF-04)
  Dado que existem 10 usuários cadastrados, sendo 4 ACTIVE, 6 DEMO e 2 ADMIN
  Quando o administrador acessa "/admin"
  Então o sistema exibe os totais 10, 4, 6 e 2 com atalho para "Usuários"

Cenário: Busca, filtro, ausência de PII e estado vazio na listagem (RF-05)
  Dado que existem usuários cadastrados em diferentes níveis e papéis
  Quando o administrador busca um termo inexistente combinando filtros "ACTIVE" e "ADMIN"
  Então o sistema exibe lista vazia com mensagem informativa e ação para limpar filtros, sem retornar CPF, telefone, data de nascimento ou endereço

Cenário: Visualização de detalhe de usuário com PII mascarada por padrão (RF-06)
  Dado que um administrador está na listagem de usuários
  Quando ele seleciona um usuário com perfil completo para visualizar o detalhe
  Então o sistema exibe identificação, completude de perfil, contagens de vínculos e os campos CPF, telefone, data de nascimento e endereço mascarados, sem expor hash de senha nem tokens

Cenário: Revelação explícita e auditada de dados pessoais (RF-11)
  Dado que o administrador visualiza o detalhe de um usuário com dados mascarados
  Quando ele aciona o botão "Revelar dados"
  Então o sistema exibe CPF, telefone, data de nascimento e endereço completos do usuário alvo e grava evento de auditoria sem armazenar os valores brutos de PII

Cenário: Promoção de usuário DEMO para ACTIVE com auditoria (RF-07)
  Dado que existe um usuário com accessTier igual a "DEMO"
  Quando o administrador altera o nível de acesso para "ACTIVE" com a justificativa "Pagamento confirmado"
  Então o usuário passa a ter accessTier igual a "ACTIVE" e um registro de auditoria guarda o valor anterior, o novo valor e a justificativa

Cenário: Promoção de USER para ADMIN e bloqueio de auto-rebaixamento (RF-08)
  Dado que o administrador "A" está autenticado
  Quando ele promove um usuário "B" de "USER" para "ADMIN" e depois tenta alterar o próprio papel de "ADMIN" para "USER"
  Então o usuário "B" passa a ter papel "ADMIN", enquanto a tentativa de auto-rebaixamento de "A" é recusada com HTTP 409 mantendo "A" como "ADMIN"

Cenário: Provisionamento manual do primeiro administrador (RF-10)
  Dado que existe uma conta cadastrada com e-mail "admin@exemplo.com" e papel "USER"
  Quando o operador executa o comando manual de promoção para "admin@exemplo.com"
  Então a conta passa a ter papel "ADMIN" e um registro de auditoria é gravado

Cenário: Falha segura no comando manual para e-mail inexistente (RF-10)
  Dado que não existe conta cadastrada com e-mail "naoexiste@exemplo.com"
  Quando o operador executa o comando manual de promoção para "naoexiste@exemplo.com"
  Então o comando encerra com erro e código de saída diferente de zero sem criar contas novas
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Sem o campo `role` padronizado não existe distinção segura entre vendedor e administrador. |
| RF-02 | Must | Requisito explícito do usuário para manter o menu lateral exclusivo para administradores. |
| RF-03 | Must | Garante que a segurança não dependa apenas da ocultação visual no menu. |
| RF-04 | Should | Facilita orientação imediata ao entrar em `/admin`, mas `/admin/usuarios` já cumpre o fluxo essencial. |
| RF-05 | Must | Necessário para localizar contas rapidamente em bases reais sem expor PII na listagem. |
| RF-06 | Must | Dá contexto mínimo (perfil, método de login e vínculos) com proteção padrão de PII. |
| RF-07 | Must | Resolve a lacuna aberta do legado de promoção `DEMO` ↔ `ACTIVE`. |
| RF-08 | Must | Viabiliza delegar e revogar privilégios administrativos com proteção contra bloqueio total. |
| RF-09 | Won't | Removido do escopo nesta entrega conforme sessão de esclarecimentos de `2026-12-22`. |
| RF-10 | Must | Viabiliza provisionar o primeiro administrador de forma segura sem variável automática no login. |
| RF-11 | Must | Atende necessidade operacional de consultar dados completos mantendo privacidade por padrão e auditoria. |
| RNF de segurança (autorização no servidor, mascaramento de PII e transação de último admin) | Must | Evita escalação de privilégio, vazamento de dados pessoais e perda irreversível de acesso administrativo. |
| RNF de desempenho (`p95 <= 500 ms`) | Should | Mantém boa experiência administrativa até escala intermediária. |
| RNF de usabilidade (`360 px` a `1280 px+`) | Must | Mantém aderência ao uso móvel e PWA já estabelecido no produto. |

## 9. Esclarecimentos

### Sessão 2026-12-22

- **Q:** Como o primeiro usuário `ADMIN` deve ser provisionado em produção e desenvolvimento?
  **R:** Opção **a** — Exclusivamente por script/comando manual único de linha de comando, sem variável de ambiente que promova contas automaticamente no login.
- **Q:** Quais ações de ciclo de vida da conta devem entrar nesta feature de Gestão de Usuários?
  **R:** Opção **d** — Apenas alterar `accessTier` (`DEMO` ↔ `ACTIVE`) e alterar `role` (`USER` ↔ `ADMIN`), sem revogar sessões nesta entrega.
- **Q:** Como dados pessoais (CPF, telefone, data de nascimento e endereço) devem ser exibidos ao administrador?
  **R:** Opção **a** — Ocultos na listagem; no detalhe, exibidos mascarados por padrão com botão **Revelar dados** que registra evento na auditoria.
- **Q:** O que deve acontecer quando um usuário comum (`USER`) autenticado acessar diretamente `/admin` ou `/admin/usuarios` no navegador?
  **R:** Opção **b** — Redirecionar silenciosamente para o Painel (`/`) e registrar a tentativa em auditoria (mantendo HTTP `403` com auditoria na API).

## 10. Lacunas

> Nenhuma lacuna em aberto após a sessão de esclarecimentos de `2026-12-22`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-22 | Versão inicial gerada por `/reversa-requirements` (fatiando o painel Administrador em `009-admin-panel-users`, `010-admin-dropshipping-catalog` e `011-admin-supplier-orders`) | reversa |
| 2026-12-22 | Esclarecimentos integrados por `/reversa-clarify` (provisionamento manual CLI, escopo focado em `accessTier`/`role` sem revogação de sessões, PII mascarada com revelação auditada e redirect silencioso para `/` em páginas `/admin/**`) | reversa |