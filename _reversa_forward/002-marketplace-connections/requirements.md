# Requirements: Conexões de Marketplaces (Contas e OAuth)

> Identificador: `002-marketplace-connections`
> Data: `2026-12-14`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica o módulo de conexões com marketplaces do **milhaum** para pequenos e médios vendedores de comércio eletrônico (persona Arthur). A entrega permite que usuários com assinatura ativa conectem múltiplas contas dos canais **Mercado Livre**, **Shopee** e **TikTok Shop** no nível de conta ou loja via protocolo OAuth (Open Authorization — protocolo de autorização aberta) oficial, mantenham renovação automática de credenciais, visualizem saúde operacional, editem apelidos e desconectem lojas preservando histórico. Assim, elimina-se a necessidade de reautenticação por anúncio e habilita-se a base unificada para os módulos de Gerenciamento, Vendas e Analítico.

## 2. Contexto a partir do legado

> Nota: Projeto em modo greenfield sem código-fonte legado prévio e sem arquivo `.reversa/principles.md` definido; decisões ancoradas nos artefatos de especificação em `_reversa_sdd/` e no adendo vigente da feature `001-user-authentication` em `_reversa_sdd/addenda/`.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/sdd/marketplace-connections.md#1-resumo` | Gerenciamento de vinculação, autenticação OAuth/API (Application Programming Interface — Interface de Programação de Aplicações), renovação automática de tokens e status operacional para Mercado Livre, Shopee e TikTok Shop com múltiplas contas por canal. | 🟡 |
| `_reversa_sdd/sdd/marketplace-connections.md#6-requisitos-funcionais` | Fluxos de conexão OAuth com parâmetro anti-CSRF (Cross-Site Request Forgery — Falsificação de Solicitação entre Sites) `state`, callback com troca de tokens, múltiplas contas com apelido, renovação automática, desconexão preservando histórico e ponto de extensão para sincronização. | 🟡 |
| `_reversa_sdd/sdd/marketplace-connections.md#11-edge-cases-e-tratamento-de-erros` | Tratamento de negação de permissão, expiração de `state` em 10 minutos, conflito de loja já conectada, retries em indisponibilidade transitória e respeito a limites de requisição (HTTP 429 — Hypertext Transfer Protocol). | 🟡 |
| `_reversa_sdd/prd.md#4-escopo-in` | Autenticação única por conta/loja do usuário no MVP (Minimum Viable Product — Produto Mínimo Viável), servindo de base para filtros globais de Loja e Conta nos módulos Vendas, Analítico e Gerenciamento em experiência Web Responsiva + PWA (Progressive Web App — Aplicação Web Progressiva). | 🟡 |
| `_reversa_sdd/personas.md#persona-1-arthur---novo-empreendedor-digital` | Vendedor iniciante a intermediário com pouco tempo disponível que conecta suas lojas à noite no computador e acompanha alertas/resultados no celular durante o dia. | 🟡 |
| `_reversa_sdd/addenda/001-user-authentication.md#resumo-da-entrega` | Usuários recém-cadastrados iniciam em modo demonstração (`DEMO`), sendo exigida assinatura ativa (`ACTIVE`) para executar ações operacionais como conectar lojas de marketplaces. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital | Centralizar múltiplas lojas de Mercado Livre, Shopee e TikTok Shop em um único painel sem precisar fazer login repetido a cada anúncio ou pedido. | Arthur acessa `Configurações > Marketplaces` à noite pelo computador com assinatura ativa, conecta duas contas Shopee e uma do Mercado Livre em menos de 2 minutos cada, define apelidos reconhecíveis para os filtros globais e, pelo celular durante o dia, recebe alerta claro caso alguma conta passe para `Requer Reconexão`. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Autorização no nível de conta/loja, não por anúncio: a vinculação OAuth ocorre uma única vez por loja externa (`external_seller_id`) de cada marketplace suportado (**Mercado Livre**, **Shopee** e **TikTok Shop**), servindo a todas as operações subsequentes de anúncios e pedidos daquela loja. 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/marketplace-connections.md#15-decisões-tomadas-decision-log`)
   - Tipo: nova
2. **RN-02:** Múltiplas contas por canal e isolamento por vendedor: um mesmo vendedor autenticado pode conectar múltiplas contas do mesmo marketplace (desde que possuam identificadores externos de loja distintos) e atribuir um apelido (`custom_label`) exibido nos filtros globais; cada conexão pertence exclusivamente a um único usuário, nunca sendo acessível a terceiros. 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/marketplace-connections.md#61-requisitos-principais` e `#12-segurança-e-privacidade`)
   - Tipo: nova
3. **RN-03:** Trava de assinatura ativa para conectar lojas: usuários em modo demonstração (`DEMO`) podem visualizar o estado da área de configurações de marketplaces e os canais suportados, mas o início de conexão ou reconexão de loja real exige assinatura ativa (`ACTIVE`). 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/addenda/001-user-authentication.md#impacto-por-artefato-da-extração`)
   - Tipo: nova
4. **RN-04:** Preservação histórica na desconexão e na reconexão: desconectar uma conta remove imediatamente os tokens de acesso e renovação e interrompe novas sincronizações, marcando o vínculo como `Desconectada`, mas preserva pedidos e registros históricos já importados para não distorcer relatórios; reconectar a mesma loja atualiza os tokens restaurando o status `Ativa` sem duplicar o registro nem perder vínculos existentes. 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/marketplace-connections.md#63-fluxos-alternativos` e `#15-decisões-tomadas-decision-log`)
   - Tipo: nova
5. **RN-05:** Habilitação configurável e conectores oficiais sem modo simulado na UI: canais fora da tríade inicial (Mercado Livre, Shopee e TikTok Shop) ficam fora do escopo; cada um dos três canais suportados possui adaptador oficial completo e chave de habilitação independente, sem endpoint OAuth simulado na interface do usuário, sendo validado localmente por suíte automatizada de testes. 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/marketplace-connections.md#4-non-goals-fora-do-escopo`, `#13-plano-de-rollout` e confirmado na sessão `2026-12-14`)
   - Tipo: nova
6. **RN-06:** Unicidade global de loja entre usuários distintos: uma loja externa (`external_seller_id` + `marketplace`) pode permanecer vinculada em estado ativo (`Ativa`, `Sincronizando` ou `Requer Reconexão`) a apenas um usuário do **milhaum** por vez; caso outro usuário tente conectá-la via OAuth enquanto esse vínculo existir em terceiro, o sistema bloqueia a operação com erro claro orientando desconexão prévia na outra conta ou contato com suporte (se for o mesmo usuário reconectando, atualiza os tokens sem duplicar o registro; se o titular anterior já houver desconectado para `Desconectada`, não há bloqueio de nova conexão). 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/marketplace-connections.md#14-open-questions` — `OQ-02` e confirmado na sessão `2026-12-14`)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve permitir ao usuário autenticado com assinatura ativa iniciar o fluxo oficial OAuth 2.0 pelos conectores de Mercado Livre, Shopee e TikTok Shop com proteção anti-CSRF por parâmetro `state` único, assinado e válido por 10 minutos, bloqueando usuários em modo demonstração, respeitando a habilitação configurável por canal e sem expor fluxo simulado na interface. | Must | Usuário autenticado com assinatura ativa seleciona "Conectar" em um canal habilitado e é redirecionado para a URL oficial do marketplace com `state` único válido por 10 minutos; usuário em modo demonstração recebe aviso bloqueando a ação até ativar assinatura; canal desabilitado não permite iniciar fluxo. | 🟢 |
| RF-02 | O sistema deve processar o retorno (callback) OAuth validando o `state` (uso único, dentro de 10 minutos e pertencente ao usuário), trocando o código de autorização pelos tokens de acesso e renovação, consultando identificador externo e nome oficial da loja no canal, verificando se a loja não está vinculada a outro usuário e persistindo os tokens cifrados com status inicial `Ativa`. | Must | Callback com `state` válido e código autorizado conclui troca de tokens em até 2 segundos, cria ou atualiza a conexão com tokens cifrados e status `Ativa`, exibe confirmação e redireciona para `Configurações > Marketplaces`; `state` expirado, já usado ou adulterado retorna rejeição HTTP 400 sem criar vínculo; loja já vinculada a outro usuário é bloqueada com aviso orientando desconexão prévia ou suporte. | 🟢 |
| RF-03 | O sistema deve suportar múltiplas contas conectadas por marketplace para o mesmo usuário e permitir definir e editar um apelido opcional (`custom_label`) exibido nos filtros globais do painel. | Must | Usuário que já possui uma conta Shopee conectada conecta uma segunda conta Shopee com `external_seller_id` distinto sem erro; o usuário edita o apelido de qualquer conta (ou o deixa nulo exibindo o nome oficial da loja) e a alteração reflete imediatamente na listagem e nos seletores globais. | 🟡 |
| RF-04 | O sistema deve renovar automaticamente o token de acesso antes do vencimento (de forma proativa ou sob demanda antes de uso), com proteção contra renovações simultâneas da mesma conta, alterando o status para `Requer Reconexão` quando o token de renovação falhar por revogação ou expiração e exibindo alerta global com ação de reconexão. | Must | Conta com token próximo ao vencimento ou expirado é renovada automaticamente antes da falha de chamada ao canal sem intervenção manual; quando o marketplace recusa o token de renovação, a conta muda para `Requer Reconexão`, registra o motivo sem expor segredos e exibe banner global com botão "Reconectar" que restaura a mesma conta para `Ativa` após novo OAuth. | 🟡 |
| RF-05 | O sistema deve permitir ao usuário desconectar manualmente uma conta conectada mediante confirmação explícita, removendo imediatamente os tokens armazenados, interrompendo sincronizações futuras e preservando dados históricos já sincronizados. | Must | Usuário confirma "Desconectar" em uma conta pertencente a ele; os tokens são apagados, o status passa para `Desconectada`, novas sincronizações são interrompidas e eventuais pedidos/anúncios já armazenados permanecem preservados. | 🟡 |
| RF-06 | O sistema deve concluir a conexão recém-autorizada diretamente com status `Ativa`, registrando ponto de extensão (gancho) e metadados de sincronização (`last_sync_at` inicialmente nulo e `last_error`) e disponibilizando suporte para acionamento futuro da importação de anúncios e pedidos pelos módulos Gerenciamento e Vendas, sem disparar busca de anúncios ou pedidos nesta entrega. | Should | Conta recém-conectada conclui OAuth diretamente como `Ativa` com `last_sync_at` nulo e gancho de sincronização registrado para os módulos futuros; o estado `Sincronizando` e os metadados de atualização suportam o acionamento posterior sem executar chamadas de importação de pedidos ou anúncios nesta entrega. | 🟢 |
| RF-07 | O sistema deve prover listagem unificada das contas do usuário autenticado (identificador interno, marketplace, nome oficial, apelido, status operacional, data de última sincronização e erro resumido quando aplicável) para `Configurações > Marketplaces` e para os seletores globais de Loja e Conta, sem jamais retornar tokens ao cliente web. | Must | Usuário autenticado consulta a lista de contas e recebe apenas suas próprias conexões (incluindo estado vazio inicial com zero contas e valores nulos em `custom_label`, `refresh_expires_at` e `last_sync_at`), sem qualquer campo de token na resposta; tentativa de acesso ou alteração de conta de outro usuário é rejeitada. | 🟡 |
| RF-08 | O sistema deve disponibilizar interface responsiva (360 px a 1440 px) compatível com PWA para `Configurações > Marketplaces`, com estado vazio acolhedor, indicadores claros de status, prevenção contra duplo clique durante requisições e tratamento explícito de cancelamento OAuth ou indisponibilidade do marketplace. | Should | Em telas de 360 px a 1440 px sem contas conectadas, é exibido estado vazio com botões de conexão dos canais suportados; durante envio ou retorno OAuth, botões ficam bloqueados contra duplo clique; negação de autorização pelo usuário no canal retorna sem criar conta exibindo aviso claro. | 🟡 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | O processamento do callback OAuth deve responder no P95 (percentil 95) em menos de 2 segundos e a listagem unificada de contas deve responder em menos de 300 ms. | `_reversa_sdd/sdd/marketplace-connections.md#7-requisitos-não-funcionais` (RNF-01) e uso ágil em rede móvel pelo PWA. | 🟡 |
| Disponibilidade | O serviço de gestão de conexões e renovação de tokens deve manter disponibilidade mínima de 99,5%, assegurando renovação bem-sucedida em pelo menos 99% das contas ativas sem exigir reconexão manual. | `_reversa_sdd/sdd/marketplace-connections.md#3-goals-objetivos` e `#7-requisitos-não-funcionais` (RNF-02). | 🟡 |
| Segurança | Tokens de acesso e renovação devem ser armazenados cifrados com criptografia autenticada forte em repouso e chave gerenciada fora do código-fonte; tokens jamais podem ser expostos em respostas HTTP, interface web ou logs; todas as rotas exigem sessão autenticada e validação estrita de propriedade do usuário e proteção anti-CSRF via `state` de uso único. | `_reversa_sdd/sdd/marketplace-connections.md#7-requisitos-não-funcionais` (RNF-03) e `#12-segurança-e-privacidade`. | 🟡 |
| Confiabilidade e Resiliência | Chamadas externas às APIs dos marketplaces durante troca de tokens, consulta da loja ou renovação devem aplicar timeout máximo de 10 segundos e até 2 retentativas para falhas transitórias (HTTP 5xx ou timeout); respostas HTTP 429 nas chamadas aos canais devem respeitar o cabeçalho `Retry-After` ou espera exponencial sem corromper nem desconectar a conta. | `_reversa_sdd/sdd/marketplace-connections.md#7-requisitos-não-funcionais` (RNF-04) e `#11-edge-cases-e-tratamento-de-erros` (EC-04, EC-05). | 🟡 |
| Usabilidade e PWA | A interface de conexões deve operar sem quebra de layout de 360 px a 1440 px, prevenir duplo clique em ações de conexão, edição de apelido e desconexão, e não armazenar respostas sensíveis de `/api/*` em cache offline. | `_reversa_sdd/sdd/marketplace-connections.md#8-design-e-interface` e `_reversa_sdd/addenda/001-user-authentication.md#resumo-da-entrega`. | 🟡 |
| Observabilidade | O sistema deve registrar eventos de auditoria com data/hora e usuário para início de OAuth, conclusão de conexão, falha de renovação, transição para `Requer Reconexão` e desconexão manual, omitindo integralmente segredos e tokens. | `_reversa_sdd/sdd/marketplace-connections.md#12-segurança-e-privacidade`. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Conexão inicial bem-sucedida de conta de marketplace (RF-01, RF-02, RF-06, RF-07)
  Dado que Arthur está autenticado no milhaum com assinatura ativa e nenhuma conta conectada
  Quando ele acessa Configurações > Marketplaces e aciona Conectar Mercado Livre
  Então o sistema gera um state anti-CSRF único com validade de 10 minutos e redireciona para o OAuth oficial do canal
  E quando o marketplace retorna ao callback com código válido e o mesmo state dentro de 10 minutos
  Então o sistema troca o código pelos tokens em menos de 2 segundos, armazena-os cifrados sem expô-los ao cliente
  E registra a loja com status Ativa e last_sync_at nulo com gancho pronto para consumo futuro, exibindo a conta na listagem

Cenário: Bloqueio de conexão de loja para usuário em modo demonstração (RF-01)
  Dado que um usuário autenticado está em modo demonstração sem assinatura ativa
  Quando ele tenta iniciar a conexão ou reconexão de uma loja do Mercado Livre, Shopee ou TikTok Shop
  Então o sistema bloqueia o redirecionamento OAuth
  E exibe aviso orientando a ativação da assinatura para liberar conexões reais

Cenário: Bloqueio de loja já conectada por outro usuário no milhaum (RF-02)
  Dado que a loja externa "ml-999" já está conectada com status Ativa em outro usuário do milhaum
  Quando Arthur conclui a autorização OAuth para a mesma loja "ml-999"
  Então o sistema bloqueia a vinculação mantendo o registro original inalterado
  E exibe erro claro orientando desconectar a loja na conta anterior ou acionar o suporte

Cenário: Múltiplas contas no mesmo marketplace com apelido personalizado (RF-03, RF-07)
  Dado que Arthur já possui uma conta Shopee conectada com identificador externo "shop-100"
  Quando ele conclui o fluxo OAuth para uma segunda conta Shopee com identificador externo "shop-200"
  E define o apelido "Shopee Principal" para a primeira e mantém nulo o apelido da segunda
  Então ambas as contas permanecem com status Ativa na listagem
  E os seletores globais exibem "Shopee Principal" para a primeira e o nome oficial da loja para a segunda

Cenário: Renovação automática de token e transição para Requer Reconexão após revogação (RF-04)
  Dado que uma conta conectada possui token de acesso próximo do vencimento
  Quando ocorre uma verificação proativa ou sob demanda com duas chamadas simultâneas para a mesma conta
  Então o sistema executa apenas uma renovação usando o token de renovação e mantém a conta com status Ativa
  Mas quando o marketplace retorna que o acesso foi revogado ou o token de renovação expirou
  Então a conta passa para o status Requer Reconexão e um banner de alerta é exibido no painel com opção de Reconectar
  E ao concluir novo OAuth para a mesma loja externa, os tokens são atualizados sem duplicar a conta

Cenário: Desconexão manual preservando histórico sincronizado (RF-05, RF-07)
  Dado que Arthur possui uma conta TikTok Shop com status Ativa e histórico já sincronizado
  Quando ele aciona Desconectar e confirma a operação no diálogo de confirmação
  Então os tokens de acesso e renovação são removidos imediatamente do servidor e novas sincronizações são interrompidas
  E o status da conta passa para Desconectada mantendo intactos os dados históricos previamente importados

Cenário: Cancelamento pelo usuário ou state OAuth inválido/expirado no callback (RF-02, RF-08)
  Dado que Arthur iniciou o fluxo OAuth para conectar uma conta Shopee
  Quando o usuário nega a autorização no marketplace ou retorna com state adulterado ou expirado após 10 minutos
  Então o sistema rejeita a vinculação sem persistir nenhuma conta nova nem alterar contas existentes
  E redireciona para Configurações > Marketplaces exibindo mensagem clara e botão para tentar novamente

Cenário: Estado vazio, responsividade PWA, indisponibilidade transitória e limite de requisições (RF-06, RF-08)
  Dado que Arthur acessa Configurações > Marketplaces em largura de 360 px ou 1440 px sem contas conectadas
  Quando ele visualiza a tela inicial ou realiza operações durante indisponibilidade temporária (HTTP 5xx/timeout > 10 s) ou limite de taxa (HTTP 429)
  Então a tela vazia exibe botões de conexão dos canais habilitados sem quebra de layout e bloqueia duplo clique durante requisições
  E falhas transitórias na troca de token aplicam até 2 retentativas com timeout de 10 segundos antes de exibir erro amigável
  E HTTP 429 nas chamadas ao canal respeita Retry-After ou espera exponencial sem desconectar a conta, mantendo o gancho de sincronização pronto para os módulos futuros
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Início do fluxo OAuth 2.0 com `state` e trava `ACTIVE`) | Must | Pré-requisito obrigatório para autorizar lojas com segurança e respeitar o regime `DEMO` vs `ACTIVE`. |
| RF-02 (Callback OAuth, unicidade global e armazenamento cifrado de tokens) | Must | Concretiza o vínculo de conta/loja que sustenta todos os módulos do MVP. |
| RF-03 (Múltiplas contas por canal e apelido customizado) | Must | Demanda explícita do PRD e dos filtros globais de Loja e Conta. |
| RF-04 (Renovação automática de tokens e fluxo `Requer Reconexão`) | Must | Garante continuidade operacional sem pedir login repetido ao vendedor. |
| RF-05 (Desconexão manual com preservação histórica) | Must | Controle de acesso e revogação pelo usuário sem corromper histórico financeiro. |
| RF-07 (Listagem unificada segura para UI e filtros globais) | Must | Contrato obrigatório consumido pela tela de Configurações e pelos módulos futuros. |
| RF-06 (Estado inicial `Ativa` e ponto de extensão para sincronização futura) | Should | Deixa metadados e gancho de sincronização prontos para Gerenciamento e Vendas sem antecipar importação de pedidos/anúncios. |
| RF-08 (Interface responsiva 360–1440 px, estados e proteção anti-duplo clique) | Should | Assegura usabilidade mobile/PWA para a persona Arthur no dia a dia. |
| RNF Segurança, Desempenho e Confiabilidade/Resiliência | Must | Protege tokens OAuth contra vazamento e evita bloqueio de credenciais nos canais por falhas ou limites de API. |
| RNF Disponibilidade, Usabilidade PWA e Observabilidade | Should | Mantém confiança contínua nas conexões ativas e rastreabilidade de falhas sem expor segredos. |

## 9. Esclarecimentos

### Sessão 2026-12-14

- **Q:** Se uma mesma loja de marketplace (mesmo `external_seller_id` e canal) já estiver conectada com status `Ativa` em outro usuário do milhaum, como o sistema deve se comportar?
  **R:** Opção a — Bloquear a nova conexão com erro claro orientando desconectar da outra conta ou acionar suporte.
- **Q:** Como está a disponibilidade das credenciais oficiais de desenvolvedor/parceiro (`client_id` e `client_secret`) para Mercado Livre, Shopee e TikTok Shop neste momento?
  **R:** Opção c — Implementar os adaptadores oficiais completos e validar localmente apenas por suíte de testes automatizados (sem endpoint simulado na UI).
- **Q:** Como deve funcionar a sincronização inicial dos últimos 90 dias (`RF-06`) nesta entrega, já que os módulos Gerenciamento (anúncios) e Vendas (pedidos) serão construídos nas próximas features?
  **R:** Opção c — Não disparar busca de anúncios/pedidos ainda: apenas concluir a conexão como `Ativa` com gancho/interface pronta para quando os módulos Gerenciamento e Vendas entrarem.

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial foram esclarecidas na sessão `2026-12-14`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-14 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-14 | Esclarecimento de 3 pontos via `/reversa-clarify` (sessão `2026-12-14`) e remoção de todas as lacunas | reversa |
