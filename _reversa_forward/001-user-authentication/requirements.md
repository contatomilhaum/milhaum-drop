# Requirements: Autenticação, Cadastro de Usuário e Perfil PWA

> Identificador: `001-user-authentication`
> Data: `2026-12-14`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

Este requisito especifica o módulo de entrada, controle de acesso inicial e gestão de identidade do **milhaum** para pequenos e médios vendedores de comércio eletrônico (persona Arthur). A entrega permite criar conta em segundos por e-mail/senha ou exclusivamente com conta Google, explorar o painel em modo de demonstração antes de assinar um plano, manter sessão persistente deslizante de 30 dias em aplicação Web Responsiva e PWA (Progressive Web App — Aplicação Web Progressiva) e completar dados cadastrais completos apenas quando fluxos operacionais exigirem. Assim, elimina-se o abandono causado por cadastros extensos no primeiro acesso, garantindo isolamento estrito dos dados por vendedor.

## 2. Contexto a partir do legado

> Nota: Projeto em modo greenfield sem código-fonte legado prévio e sem arquivo `.reversa/principles.md` definido; decisões ancoradas nos artefatos de especificação em `_reversa_sdd/` e nas definições confirmadas pelo usuário na sessão de esclarecimentos.

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/prd.md#4-escopo-in` | Entrega obrigatória em formato Web Responsivo + PWA com acesso móvel para acompanhamento diário e operação completa em desktop à noite. | 🟡 |
| `_reversa_sdd/prd.md#6-restrições` | Coleta e armazenamento de CPF (Cadastro de Pessoas Físicas) na trava de pedido de dropshipping exigem proteção de dados pessoais conforme a LGPD (Lei Geral de Proteção de Dados). | 🟡 |
| `_reversa_sdd/personas.md#persona-1-arthur---novo-empreendedor-digital` | Empreendedor com outro emprego principal e nível técnico iniciante a intermediário que precisa acessar rápido pelo celular e operar anúncios à noite. | 🟡 |
| `_reversa_sdd/sdd/user-authentication.md#6-requisitos-funcionais` | Cadastro mínimo com nome completo, e-mail e senha ou login social exclusivo via Google OAuth (Open Authorization — protocolo de autorização aberta), recuperação em 30 minutos e trava tardia de perfil. | 🟡 |
| `_reversa_sdd/handoff.md#2-decisões-consolidadas-nesta-sessão` | Conta de usuário único no MVP (Minimum Viable Product — Produto Mínimo Viável), login social restrito ao Google e padrão `CompletarPerfil` antes de pedidos de dropshipping. | 🟡 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| Arthur — Novo empreendedor digital | Criar conta rapidamente à noite pelo computador, explorar o painel sem fricção e consultar resultados pelo celular durante o trabalho sem digitar credenciais repetidas vezes. | Arthur cria sua conta em menos de 60 segundos com e-mail/senha ou conta Google, explora o painel em modo demonstração, ativa assinatura quando for conectar lojas, instala o PWA no celular com sessão de 30 dias e completa CPF, telefone, endereço completo e data de nascimento no modal `CompletarPerfil` apenas ao enviar o primeiro pedido de dropshipping. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** Cadastro inicial enxuto: a criação de conta exige exclusivamente nome completo, e-mail válido e senha (mínimo de 8 caracteres) ou autenticação social com conta Google, deixando `cpf` e demais campos complementares nulos e `perfil_completo` falso no primeiro acesso. 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/user-authentication.md#15-decisões-tomadas-decision-log`)
   - Tipo: nova
2. **RN-02:** Isolamento mono-usuário no MVP: cada conta autenticada representa exatamente um vendedor, sem múltiplos usuários, convites de equipe ou RBAC (Role-Based Access Control — Controle de Acesso Baseado em Papéis), e todos os dados consultados pertencem exclusivamente ao usuário da sessão ativa. 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/user-authentication.md#4-non-goals-fora-do-escopo`)
   - Tipo: nova
3. **RN-03:** Provedor social único, vinculação e exclusividade sem senha local: o login social aceita exclusivamente contas Google; quando o e-mail verificado retornado pelo Google já existir em uma conta local, o sistema vincula o identificador Google à conta existente sem duplicar o cadastro; contas criadas exclusivamente via Google não possuem nem permitem definir senha local, orientando por e-mail o acesso via Google em caso de solicitação de recuperação. 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/user-authentication.md#63-fluxos-alternativos` e confirmado na sessão 2026-12-14)
   - Tipo: nova
4. **RN-04:** Trava tardia de perfil (`CompletarPerfil`): fluxos operacionais que exijam identificação formal (como a criação de pedido para fabricante no módulo Dropshipping) consultam a completude do perfil antes de prosseguir e, caso faltem os dados obrigatórios — CPF (11 dígitos com validação dos dígitos verificadores), telefone celular de contato, endereço completo com CEP (Código de Endereçamento Postal) e data de nascimento — bloqueiam a ação abrindo o preenchimento obrigatório sem perder os dados da operação iniciada. 🟢
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/user-authentication.md#63-fluxos-alternativos` e confirmado na sessão 2026-12-14)
   - Tipo: nova
5. **RN-05:** Unicidade de credenciais e documento: o sistema impede o cadastro duplicado de e-mail, de identificador Google e de CPF válido (11 dígitos numéricos com validação dos dígitos verificadores). 🟡
   - Origem no legado: n/a (projeto greenfield; ancorado em `_reversa_sdd/sdd/user-authentication.md#9-modelo-de-dados`)
   - Tipo: nova
6. **RN-06:** Regime de acesso inicial em modo demonstração: após o cadastro, o usuário acessa imediatamente o painel para navegação e exploração em modo de demonstração, exigindo assinatura ativa apenas para conectar contas de marketplaces, publicar anúncios ou executar operações reais. 🟢
   - Origem no legado: n/a (projeto greenfield; confirmado na sessão 2026-12-14)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve permitir a criação de conta com nome completo, e-mail válido inédito e senha com no mínimo 8 caracteres, rejeitando duplicidade de e-mail e submissões concorrentes duplicadas. | Must | Visitante informa nome completo, e-mail inédito e senha com 8 ou mais caracteres; o sistema cria o usuário com perfil incompleto e autentica imediatamente no painel em modo demonstração; e-mail já existente retorna aviso de conflito sem criar novo registro. | 🟡 |
| RF-02 | O sistema deve permitir cadastro e login social exclusivamente com conta Google via OAuth, criando nova conta ou vinculando a conta existente pelo e-mail verificado, sem criar usuário parcial em caso de cancelamento ou falha. | Must | Visitante aciona "Continuar com Google" e autoriza o consentimento; o sistema autentica e redireciona ao painel; em cancelamento ou timeout superior a 10 segundos, retorna à tela de login com aviso claro e sem persistir usuário incompleto. | 🟡 |
| RF-03 | O sistema deve autenticar usuários por e-mail e senha mantendo sessão persistente com validade deslizante de 30 dias (renovada pelo uso) compatível com navegador desktop e PWA instalado, aplicando bloqueio temporário por excesso de tentativas inválidas e recusando senha local para contas criadas exclusivamente via Google. | Must | Usuário com credenciais válidas mantém sessão ativa por 30 dias deslizantes ao reabrir o PWA até expiração por inatividade ou logout explícito; após 5 tentativas inválidas no mesmo e-mail ou endereço IP (Internet Protocol — Protocolo de Internet) em 15 minutos, novas tentativas são bloqueadas por 15 minutos com exibição do tempo restante. | 🟢 |
| RF-04 | O sistema deve permitir a redefinição de senha via solicitação por e-mail com geração de link único válido por 30 minutos, invalidação imediata após uso, limite de até 3 solicitações a cada 60 minutos (intervalo mínimo de 60 segundos entre envios) e envio de orientação para acessar com Google quando a conta for exclusiva do login social. | Must | Usuário solicita recuperação respeitando o intervalo de 60 segundos e o teto de 3 envios por hora e recebe resposta neutra na tela; para conta com senha local, define nova senha em até 30 minutos e invalida o link após uso; para conta exclusiva do Google, nenhuma senha local é criada e o e-mail orienta entrar via "Continuar com Google". | 🟢 |
| RF-05 | O sistema deve permitir visualizar e atualizar os dados complementares obrigatórios de perfil (CPF válido e único, telefone celular de contato, endereço completo com CEP e data de nascimento) na página de Perfil e no modal `CompletarPerfil`. | Must | Usuário autenticado informa CPF válido, telefone, endereço completo com CEP e data de nascimento; ao salvar, o sistema valida todos os campos obrigatórios, marca `perfil_completo` como verdadeiro e libera imediatamente a ação pendente; campo ausente, CPF inválido ou CPF já vinculado a outra conta mantém o formulário aberto com erro específico. | 🟢 |
| RF-06 | O sistema deve expor consulta síncrona do estado de completude do perfil (`temCpf`, `perfil_completo` e dados cadastrais obrigatórios) para consumo dos demais módulos antes de ações críticas. | Must | Módulo consumidor consulta completude de usuário sem perfil completo e recebe estado falso; após conclusão do `CompletarPerfil` com CPF, telefone, endereço completo e data de nascimento, a consulta retorna estado verdadeiro e o módulo retoma a operação preservando os dados já preenchidos pelo usuário. | 🟢 |
| RF-07 | O sistema deve permitir que o usuário encerre a sessão (logout), invalidando a sessão tanto no servidor quanto no armazenamento local do PWA e bloqueando acesso a rotas privadas. | Must | Usuário autenticado aciona "Sair"; o sistema invalida a sessão ativa, limpa o estado autenticado local, redireciona para a tela de login e recusa acessos subsequentes a rotas privadas sem nova autenticação. | 🟡 |
| RF-08 | O sistema deve apresentar interface responsiva de entrada (alternância entre login e cadastro, recuperação de senha e perfil) com estados explícitos de vazio, carregamento (botão bloqueado contra duplo clique) e erro em larguras de 360 px a 1440 px. | Should | Usuário navega entre login, cadastro e perfil em celular (360 px) e desktop (1440 px) sem quebra de layout; durante qualquer envio, o botão permanece desabilitado com indicador de carregamento até a conclusão ou erro da operação. | 🟡 |
| RF-09 | O sistema deve expor o estado de acesso da conta (`modo demonstracao` vs. `assinatura ativa`) após a autenticação, permitindo navegar no painel em modo demonstração e bloqueando ações operacionais (conectar lojas, publicar anúncios e executar operações) até que haja assinatura ativa. | Must | Usuário recém-cadastrado acessa e navega pelo painel em modo demonstração sem bloqueio de tela inicial; ao acionar conexão de loja ou publicação/operação sem assinatura ativa, o sistema bloqueia a ação exibindo aviso claro de necessidade de assinatura ativa. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | Operações de autenticação, consulta de sessão e consulta de completude do perfil devem responder no P95 (percentil 95) em menos de 400 ms. | `_reversa_sdd/sdd/user-authentication.md#7-requisitos-não-funcionais` (uso rápido em rede móvel 4G pelo PWA). | 🟡 |
| Disponibilidade | O fluxo de autenticação e validação de sessão deve manter disponibilidade mínima de 99,5%. | `_reversa_sdd/sdd/user-authentication.md#7-requisitos-não-funcionais` (porta de entrada obrigatória de todos os módulos). | 🟡 |
| Segurança | Senhas devem ser protegidas por derivação criptográfica unidirecional com sal; credenciais, CPF, endereço, data de nascimento e demais PII (Personally Identifiable Information — Dados Pessoais Identificáveis) devem trafegar exclusivamente sobre canal cifrado, respeitar a LGPD, nunca retornar segredos de senha em respostas e isolar dados pelo identificador do usuário autenticado; sessão deslizante de 30 dias deve ser protegida contra leitura por scripts no navegador. | `_reversa_sdd/sdd/user-authentication.md#12-segurança-e-privacidade`, `_reversa_sdd/prd.md#6-restrições` e sessão 2026-12-14. | 🟢 |
| Usabilidade e PWA | A interface deve operar de 360 px a 1440 px, oferecer instalação como PWA com manifesto válido e prevenir duplo clique durante requisições em andamento. | `_reversa_sdd/sdd/user-authentication.md#8-design-e-interface` e `#7-requisitos-não-funcionais`. | 🟡 |
| Confiabilidade | Chamadas externas ao provedor Google e ao serviço de envio de e-mail devem aplicar timeout máximo de 10 segundos com tratamento seguro de falha sem deixar cadastros parciais. | `_reversa_sdd/sdd/user-authentication.md#11-edge-cases-e-tratamento-de-erros` (EC-03). | 🟡 |
| Observabilidade | O sistema deve registrar eventos de login bem-sucedido, falha de login, bloqueio temporário, troca de senha, preenchimento de perfil completo e logout com data/hora e IP anonimizado. | `_reversa_sdd/sdd/user-authentication.md#12-segurança-e-privacidade`. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Cadastro inicial bem-sucedido por e-mail e senha em modo demonstração (RF-01, RF-08, RF-09)
  Dado que um visitante acessa a tela de cadastro em largura de 360 px ou 1440 px
  Quando ele preenche nome completo válido, e-mail inédito e senha com 8 caracteres e aciona criar conta
  Então o botão entra em estado de carregamento bloqueando duplo clique
  E a conta é criada com CPF nulo, perfil_completo igual a falso e estado inicial em modo demonstração
  E o usuário é autenticado e redirecionado para o painel inicial para navegação demonstrativa

Cenário: Bloqueio de ação operacional sem assinatura ativa (RF-09)
  Dado que um usuário autenticado está em modo demonstração sem assinatura ativa
  Quando ele tenta conectar uma loja de marketplace, publicar anúncio ou operar um pedido real
  Então o sistema bloqueia a execução da ação operacional
  E exibe aviso orientando a ativação da assinatura para liberar operações reais

Cenário: Tentativa de cadastro com e-mail duplicado ou senha curta (RF-01)
  Dado que já existe uma conta cadastrada com o e-mail "arthur@exemplo.com"
  Quando um visitante tenta cadastrar outra conta com "arthur@exemplo.com" ou com senha de 7 caracteres
  Então o sistema rejeita o cadastro sem criar registro duplicado
  E exibe mensagem orientando o usuário a corrigir o campo ou realizar login

Cenário: Cadastro ou login social exclusivo com conta Google e vinculação automática (RF-02)
  Dado que um visitante está na tela de entrada e possui conta Google com e-mail verificado
  Quando ele aciona "Continuar com Google" e conclui a autorização dentro de 10 segundos
  Então o sistema localiza a conta existente pelo e-mail para vincular o identificador Google ou cria uma nova conta sem exigir senha local
  E inicia a sessão autenticada no painel principal

Cenário: Falha, cancelamento ou timeout no login com Google (RF-02)
  Dado que um visitante iniciou a autenticação via "Continuar com Google"
  Quando o visitante cancela a autorização ou o provedor Google excede 10 segundos sem resposta
  Então o sistema interrompe o fluxo sem criar usuário parcial no banco
  E retorna à tela de login exibindo aviso orientando tentar novamente ou usar e-mail e senha

Cenário: Login válido com sessão deslizante de 30 dias no PWA e bloqueio por força bruta (RF-03)
  Dado que um usuário possui conta ativa por e-mail e senha
  Quando ele realiza login com sucesso no PWA instalado e reabre o aplicativo dentro da janela deslizante de 30 dias desde o último uso
  Então a sessão é renovada e o painel carrega autenticado sem solicitar credenciais novamente
  Mas quando ocorrem mais de 5 tentativas de senha incorreta para o mesmo e-mail ou IP em 15 minutos
  Então o sistema bloqueia novas tentativas por 15 minutos e exibe o tempo restante de espera

Cenário: Solicitação e conclusão de redefinição de senha dentro dos limites de envio e janela válida (RF-04)
  Dado que um usuário cadastrado com e-mail e senha esqueceu sua credencial
  Quando ele solicita a redefinição respeitando o intervalo mínimo de 60 segundos e até 3 envios em 60 minutos
  E acessa o link recebido em até 30 minutos para definir nova senha com pelo menos 8 caracteres
  Então o sistema atualiza a senha e invalida o link utilizado imediatamente após o uso

Cenário: Recuperação de senha ou tentativa de senha local em conta exclusiva do Google (RF-03, RF-04)
  Dado que um usuário criou conta exclusivamente via Google sem senha local cadastrada
  Quando ele solicita "Esqueci minha senha" informando seu e-mail
  Então a tela exibe resposta neutra padrão sem confirmar existência de conta
  E o sistema envia e-mail orientando o usuário a acessar via "Continuar com Google" sem criar senha local

Cenário: Tentativa de redefinição com link expirado, já utilizado ou excesso de solicitações (RF-04)
  Dado que um usuário acessa um link emitido há mais de 30 minutos ou já consumido, ou solicita o 4º envio em menos de 60 minutos
  Quando ele tenta confirmar a troca de senha ou solicitar novo envio antes do limite
  Então o sistema recusa a operação
  E informa que o link está inválido (com ação para novo envio quando elegível) ou exibe o tempo de espera restante

Cenário: Completude tardia de perfil via trava CompletarPerfil (RF-05, RF-06)
  Dado que um usuário autenticado com perfil incompleto tenta criar um pedido no módulo Dropshipping
  Quando o sistema consulta a completude do perfil e detecta perfil_completo igual a falso
  Então o fluxo abre o modal CompletarPerfil preservando os dados do pedido iniciado
  E quando o usuário informa CPF válido, telefone, endereço completo com CEP e data de nascimento e salva
  Então perfil_completo passa a verdadeiro e o fluxo de pedido é retomado automaticamente

Cenário: Rejeição de CPF inválido, duplicado ou campo obrigatório ausente (RF-05)
  Dado que um usuário está preenchendo o modal CompletarPerfil ou a tela de Perfil
  Quando ele informa CPF com dígitos verificadores inválidos, CPF pertencente a outra conta, ou deixa telefone, endereço completo ou data de nascimento em branco
  Então o sistema bloqueia o salvamento mantendo o modal aberto
  E exibe mensagem de erro específica no campo correspondente sem liberar a operação travada

Cenário: Logout e proteção de rotas privadas (RF-07)
  Dado que um usuário está autenticado no sistema
  Quando ele aciona "Sair"
  Então a sessão é invalidada no servidor e no armazenamento local do navegador ou PWA
  E qualquer tentativa posterior de acessar uma rota privada sem novo login redireciona para a tela de entrada
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 (Cadastro e-mail/senha) | Must | Porta de entrada mínima para criação de conta de vendedor sem fricção. |
| RF-02 (Login social exclusivo Google) | Must | Reduz o tempo de entrada para menos de 15 segundos para público iniciante. |
| RF-03 (Autenticação e sessão deslizante de 30 dias no PWA) | Must | Garante acesso contínuo pelo celular durante o dia e proteção contra força bruta. |
| RF-04 (Recuperação de senha e orientação Google-only) | Must | Essencial para autoatendimento de contas com limite anti-abuso e sem expor e-mails. |
| RF-05 (Perfil completo e modal `CompletarPerfil`) | Must | Habilita coleta tardia e validação de CPF, telefone, endereço completo e data de nascimento antes de operações formais. |
| RF-06 (Consulta de completude `temCpf` / `perfil_completo`) | Must | Contrato obrigatório para integração segura com o módulo Dropshipping. |
| RF-07 (Logout seguro) | Must | Requisito básico de segurança para encerramento de sessão em dispositivos compartilhados. |
| RF-08 (Responsividade 360–1440 px e estados de interface) | Should | Garante experiência consistente mobile/desktop e evita envios duplicados. |
| RF-09 (Estado de acesso em modo demonstração vs. assinatura ativa) | Must | Permite que o visitante conheça o painel antes de assinar, bloqueando operações reais sem assinatura. |
| RNF Segurança, Desempenho e Confiabilidade | Must | Protege PII (CPF, endereço, data de nascimento, e-mail) sob LGPD e assegura resposta ágil em rede móvel. |
| RNF Observabilidade e Disponibilidade | Should | Sustenta diagnóstico operacional e confiabilidade de acesso na janela inicial de lançamento. |

## 9. Esclarecimentos

### Sessão 2026-12-14

- **Q:** Após criar a conta (por e-mail/senha ou Google), como deve funcionar a liberação de acesso aos módulos do milhaum no MVP?
  **R:** Opção b — Acesso liberado para navegar no painel em modo de demonstração, exigindo assinatura ativa apenas para conectar lojas, publicar anúncios ou operar.
- **Q:** Além do CPF, quais campos cadastrais devem ser obrigatórios na trava `CompletarPerfil` antes de liberar pedidos no módulo Dropshipping?
  **R:** Resposta livre — CPF + Telefone + Endereço Completo + Data de nascimento.
- **Q:** Qual política de expiração da sessão persistente no PWA (celular/desktop) e de limite de envio de recuperação de senha deve ser adotada?
  **R:** Opção a — Sessão com validade deslizante de 30 dias (renovada pelo uso) e limite de até 3 envios de recuperação por e-mail a cada 60 minutos (cooldown de 60 segundos).
- **Q:** Como o sistema deve reagir se uma conta criada exclusivamente via Google tentar entrar por senha local ou solicitar "Esqueci minha senha"?
  **R:** Opção b — Não permitir senha local nessa conta; manter resposta neutra na tela de recuperação e enviar orientação por e-mail para usar "Continuar com Google".

## 10. Lacunas

Nenhuma lacuna em aberto (todas as dúvidas da versão inicial foram esclarecidas na sessão `2026-12-14`).

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-14 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-14 | Esclarecimento de 4 pontos via `/reversa-clarify` (sessão `2026-12-14`) e remoção de todas as lacunas | reversa |
