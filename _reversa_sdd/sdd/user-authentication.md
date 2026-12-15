# Spec: Autenticação, Cadastro de Usuário e Perfil PWA

> Selo 🟡 PLANEJADO em todos os itens. Especificação orientada a comportamento para o componente `user-authentication` do projeto **milhaum**.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-14
**Reviewers:** N/A

---

## 1. Resumo

🟡 O componente `user-authentication` gerencia o cadastro inicial, autenticação (via e-mail/senha e login social exclusivamente com Google), recuperação de senha, sessão segura em Web Responsivo + PWA e completude progressiva de perfil (CPF e dados cadastrais obrigatórios na trava de operação, como no módulo Dropshipping).

---

## 2. Contexto e Motivação

**Problema:**
🟡 Pequenos e médios empreendedores com outro emprego principal precisam acessar o **milhaum** tanto pelo computador à noite quanto pelo celular (PWA) durante o dia. Um onboarding longo que exige CPF, endereço e dados fiscais já no primeiro acesso gera abandono antes que o usuário conheça o sistema; ao mesmo tempo, operações com fabricantes de dropshipping exigem CPF validado antes da emissão de pedido.

**Evidências:**
🟡 Definido no [`prd.md`](../prd.md) e validado na entrevista do componente: cadastro inicial mínimo (nome, e-mail e senha ou Google OAuth) com trava tardia de dados complementares, espelhando o padrão de `CompletarPerfil` consolidado no `handoff.md`.

**Por que agora:**
🟡 É a porta de entrada obrigatória de todos os demais módulos do MVP (conexões de marketplaces, catálogo, vendas e dashboard), garantindo isolamento de dados por usuário único desde o primeiro acesso.

---

## 3. Goals (Objetivos)

- 🟡 G-01: Permitir criação de conta e login por e-mail/senha ou exclusivamente via Google OAuth em menos de 60 segundos.
- 🟡 G-02: Garantir isolamento estrito dos dados de lojas, produtos e pedidos por conta de usuário único no MVP.
- 🟡 G-03: Permitir completude progressiva de perfil (CPF e telefone/endereço) antes de fluxos que exijam identificação formal, sem bloquear a exploração inicial do painel.
- 🟡 G-04: Manter sessão persistente e segura no navegador desktop e no PWA instalado no celular com renovação automática de sessão.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---|---|---|---|
| 🟡 Taxa de conclusão de cadastro inicial | 🟡 0% (greenfield) | 🟡 >= 85% dos cadastros iniciados | 🟡 3 meses |
| 🟡 Tempo médio de login/cadastro inicial | 🟡 N/A | 🟡 < 60 segundos (< 15s via Google) | 🟡 3 meses |
| 🟡 Disponibilidade do fluxo de autenticação | 🟡 N/A | 🟡 >= 99,5% | 🟡 3 meses |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Múltiplos usuários, convites de equipe ou controle granular de permissões (RBAC) dentro de uma mesma loja no MVP (cada conta representa um único vendedor).
- 🟡 NG-02: Login social com outros provedores além do Google (ex.: Facebook, Apple, GitHub ou TikTok Login).
- 🟡 NG-03: Verificação biométrica nativa exclusiva de App Store / Google Play (o MVP utiliza Web Responsivo + PWA).
- 🟡 NG-04: Fluxo de checkout de assinatura/pagamento recorrente dentro deste componente (tratado em cobrança ou em evolução futura, marcado como questão em aberto).

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 **Arthur — Novo empreendedor digital** (nível técnico iniciante a intermediário; acessa via desktop à noite para cadastrar produtos e via PWA no celular durante o dia para acompanhar resultados).
**Usuário secundário:** 🟡 Nenhum no MVP (conta única por vendedor).

**Jornada atual (sem a feature):**
1. 🟡 Arthur precisa gerenciar senhas separadas em painéis de marketplaces distintos (Mercado Livre, Shopee, TikTok Shop) ou planilhas locais sem controle unificado.
2. 🟡 Ao tentar operar em ferramentas corporativas complexas, enfrenta formulários extensos de empresa antes de visualizar qualquer tela útil.

**Jornada futura (com a feature):**
1. 🟡 Arthur cria sua conta no **milhaum** informando apenas nome, e-mail e senha (ou em 1 clique com Google) e entra direto no painel.
2. 🟡 Instala o PWA na tela inicial do celular para manter a sessão ativa ao longo do dia.
3. 🟡 Quando decide enviar seu primeiro pedido ao fabricante de dropshipping, completa CPF e dados obrigatórios no modal de perfil em menos de 1 minuto e prossegue sem perder o contexto.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | 🟡 O sistema deve permitir que o usuário crie uma conta informando exclusivamente nome completo, e-mail válido e senha (mínimo 8 caracteres). | Must | Dado um visitante na tela de cadastro, quando informa nome, e-mail inédito e senha >= 8 caracteres, então a conta é criada e o usuário é autenticado no painel principal. |
| RF-02 | 🟡 O sistema deve permitir que o usuário realize cadastro ou login social utilizando exclusivamente uma conta Google via OAuth 2.0. | Must | Dado um visitante na tela de login/cadastro, quando clica em "Continuar com Google" e autoriza o consentimento, então o sistema cria ou localiza a conta pelo e-mail verificado e inicia a sessão sem solicitar senha local. |
| RF-03 | 🟡 O sistema deve autenticar usuários cadastrados via e-mail e senha com hash seguro e controle de sessão via cookie/token seguro compatível com PWA. | Must | Dado um usuário com credenciais válidas, quando submete o login, então recebe sessão ativa que permanece válida ao reabrir o PWA no celular até expiração configurada ou logout explícito. |
| RF-04 | 🟡 O sistema deve permitir a redefinição de senha via link temporário com validade de 30 minutos enviado para o e-mail cadastrado. | Must | Dado um usuário cadastrado por e-mail/senha que clicou em "Esqueci minha senha", quando solicita recuperação, então recebe link único que expira em 30 minutos e permite definir nova senha. |
| RF-05 | 🟡 O usuário deve poder visualizar e atualizar os dados complementares de perfil (CPF válido com dígito verificador, telefone/WhatsApp e dados cadastrais básicos) a qualquer momento na página de Perfil ou quando acionado por trava operacional. | Must | Dado um usuário autenticado sem CPF preenchido, quando preenche um CPF válido e salva o perfil, então o campo `perfil_completo` passa a verdadeiro e o fluxo bloqueado é desbloqueado imediatamente. |
| RF-06 | 🟡 O sistema deve expor uma consulta rápida do status de completude do perfil (`temCpf`, dados básicos) para que módulos como o Dropshipping bloqueiem ações críticas antes da completude cadastral. | Must | Dado um usuário sem CPF tentando acionar um pedido de dropshipping, quando o módulo consulta o status do perfil, então retorna `temCpf = false` e abre o fluxo de completude sem perder os dados da ação anterior. |
| RF-07 | 🟡 O sistema deve permitir que o usuário encerre a sessão atual (logout) invalidando o token de sessão no servidor e no armazenamento local do PWA. | Must | Dado um usuário autenticado, quando clica em "Sair", então a sessão é invalidada e qualquer requisição subsequente a rotas privadas retorna HTTP 401 e redireciona para `/login`. |

### 6.2 Fluxo Principal (Happy Path)

1. O usuário acessa a URL do **milhaum** (desktop ou celular) e visualiza a tela de entrada com opções de login por e-mail/senha e "Continuar com Google".
2. O usuário escolhe "Criar conta", informa nome, e-mail e senha (ou seleciona Google OAuth).
3. O sistema valida os campos, cria o registro único de vendedor com `cpf = null` e inicia a sessão autenticada.
4. O sistema redireciona o usuário para o painel inicial (Dashboard / onboarding de conexões de marketplace).
5. Resultado: o usuário está autenticado e apto a explorar os 4 módulos, com trava cadastral ativa apenas quando o fluxo exigir CPF/dados complementares.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Completude Tardia via Trava de Perfil:**
1. O usuário autenticado aciona a criação de pedido no módulo Dropshipping sem ter CPF cadastrado.
2. O sistema intercepta a ação, exibe o modal `CompletarPerfil` solicitando CPF e telefone/WhatsApp.
3. Após validação e salvamento com sucesso, o sistema atualiza o cache de sessão e retoma automaticamente a tela de pedido.

**Fluxo Alternativo B — Vinculação de Login Google a E-mail Já Cadastrado:**
1. O usuário já possui conta criada via e-mail/senha e clica em "Continuar com Google" com o mesmo endereço de e-mail verificado pelo Google.
2. O sistema vincula o identificador `google_sub` à conta existente e inicia a sessão normalmente sem duplicar o usuário.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|---|---|---|---|
| RNF-01 | Performance | P95 < 400 ms para login e consulta de perfil | Resposta ágil em rede móvel 4G para uso no PWA |
| RNF-02 | Disponibilidade | >= 99,5% uptime | Falha bloqueia acesso a toda a plataforma |
| RNF-03 | Segurança | Senhas com Argon2id ou bcrypt (custo >= 10), HTTPS obrigatório, cookies HttpOnly/SameSite | Proteção contra brute-force e sequestro de sessão |
| RNF-04 | Responsividade e PWA | Layout funcional em viewports de 360px a 1440px, manifesto PWA e suporte a instalação | Garante experiência consistente no celular e desktop |

---

## 8. Design e Interface

**Componentes afetados:** Telas `/login`, `/cadastro`, `/recuperar-senha`, componente de cabeçalho/avatar do usuário (canto inferior esquerdo do menu lateral conforme referência), tela `Configurações > Meu Perfil` (`/perfil`) e modal reutilizável `CompletarPerfil`.

**Comportamento esperado:**
O usuário alterna entre Login e Cadastro em uma única interface limpa, com destaque igual para "Continuar com Google" e formulário de e-mail/senha. Durante requisições de autenticação ou salvamento de perfil, o botão de envio entra em estado de carregamento e fica desabilitado para evitar duplo clique.

**Estados da UI:**
- Estado vazio: campos em branco com placeholders instrutivos (ex.: máscara `000.000.000-00` no CPF ao completar perfil).
- Estado de carregamento: botão desabilitado com indicador de progresso e texto "Autenticando..." ou "Salvando...".
- Estado de erro: mensagem inline objetiva abaixo do campo inválido ou banner superior para erro de credenciais/Google OAuth sem expor detalhes internos.
- Estado de sucesso: redirecionamento imediato para o painel no login/cadastro ou fechamento automático do modal `CompletarPerfil` com feedback visual de confirmação.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
User {
  id: uuid (PK)
  name: string (obrigatório)
  email: string (único, obrigatório)
  password_hash: string (nullable se criado exclusivamente via Google)
  google_sub: string (único, nullable)
  cpf: string (11 dígitos normalizados, único quando preenchido, nullable)
  phone_whatsapp: string (nullable)
  profile_completed: boolean (default false)
  created_at: timestamp
  updated_at: timestamp
}

PasswordResetToken {
  id: uuid (PK)
  user_id: uuid (FK -> User.id)
  token_hash: string (único)
  expires_at: timestamp (created_at + 30 min)
  used_at: timestamp (nullable)
}
```

**Migrações necessárias:** Sim — criação inicial das tabelas `User` e `PasswordResetToken`.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|---|---|---|
| Google Identity / OAuth 2.0 | Obrigatória (para login social) | Usuário ainda consegue autenticar via e-mail/senha; exibir mensagem clara orientando uso de e-mail/senha em caso de falha do provedor |
| Serviço de envio de e-mail transacional (SMTP/API) | Obrigatória (para recuperação de senha) | Impede envio do link de redefinição; registrar erro e informar usuário para tentar novamente após 5 minutos |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---|---|---|
| EC-01: E-mail duplicado no cadastro | Usuário tenta cadastrar e-mail já existente no banco | O sistema retorna HTTP 409 e exibe mensagem: "Já existe uma conta com este e-mail. Faça login ou recupere sua senha." |
| EC-02: CPF inválido ou duplicado na trava de perfil | Usuário informa CPF com dígitos verificadores inválidos ou já vinculado a outra conta | O sistema bloqueia o salvamento, mantém o modal aberto e exibe erro específico no campo CPF sem liberar a operação travada. |
| EC-03: Timeout ou indisponibilidade do Google OAuth | Provedor Google retorna erro 5xx, timeout > 10s ou usuário cancela consentimento | O sistema interrompe o fluxo de OAuth com fallback seguro, retorna para `/login` e exibe aviso claro sem criar usuário parcial. |
| EC-04: Tentativas excessivas de login (brute-force) | Mais de 5 tentativas inválidas de senha no mesmo e-mail/IP em 15 minutos | O sistema aplica bloqueio temporário por 15 minutos (HTTP 429) e informa o tempo restante para nova tentativa. |
| EC-05: Token de recuperação expirado ou já utilizado | Usuário acessa link de redefinição após 30 minutos ou após já ter trocado a senha | O sistema invalida a operação e exibe opção em um clique para solicitar um novo link de recuperação. |

---

## 12. Segurança e Privacidade

- **Autenticação:** Obrigatória em todas as rotas da aplicação exceto `/login`, `/cadastro`, `/recuperar-senha` e callback OAuth do Google.
- **Autorização:** Modelo mono-usuário no MVP: todas as consultas de domínio filtram estritamente pelo `user_id` extraído da sessão autenticada no servidor.
- **Dados sensíveis:** CPF, e-mail e `password_hash` são tratados como PII sob LGPD; `password_hash` nunca é retornado em respostas da API; CPF deve ser armazenado criptografado ou com acesso restrito ao próprio titular e aos fluxos autorizados de pedido.
- **Auditoria:** Registrar eventos de login bem-sucedido, falha de login, alteração de senha, preenchimento de CPF e logout com timestamp e IP anonimizado.

---

## 13. Plano de Rollout

- **Estratégia:** Lançamento direto (Big bang controlado para o MVP fechado dos primeiros 20 usuários pagantes), com validação em ambiente de homologação antes da produção.
- **Como reverter (rollback):** Desativar rota de cadastro público via variável de ambiente (`SIGNUP_ENABLED=false`) ou reverter deploy da imagem da aplicação preservando o esquema de banco de dados.
- **Monitoramento pós-deploy:** Acompanhar taxa de erro HTTP 5xx em `/auth/*`, falhas de callback do Google OAuth e taxa de sucesso na completude de CPF nas primeiras 48h.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---|---|---|---|
| OQ-01 | ⚠️ ABERTO: Além do CPF, quais outros campos exatos compõem as "demais informações obrigatórias" na trava de perfil (ex.: telefone/WhatsApp, endereço completo, CEP, data de nascimento)? | Médio | Henrique | Antes do `/reversa-plan` |
| OQ-02 | ⚠️ ABERTO: O acesso inicial após o cadastro entra em período de teste gratuito (trial) ou exige assinatura prévia antes de acessar os módulos para atingir a meta de 20 pagantes? | Alto | Henrique | Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---|---|---|
| Login social exclusivamente com Google + e-mail/senha | Apenas e-mail/senha; múltiplos provedores sociais (Facebook, Apple) | Reduz fricção de entrada para o público iniciante sem multiplicar manutenção de provedores no MVP |
| Coleta mínima no cadastro e trava tardia de CPF/dados | Formulário completo obrigatório no cadastro | Reduz abandono inicial e reaproveita o padrão validado de `CompletarPerfil` do `handoff.md` |
| Conta de usuário único no MVP | Multi-usuário com convites e papéis (RBAC) | Alinhado ao perfil solo do Arthur e evita complexidade desnecessária nos primeiros 3 meses |

---

## Apêndice

### Referências
- [`prd.md`](../prd.md)
- [`personas.md`](../personas.md)
- `handoff.md` (seção Trava de Cadastro CRM & Validação de Perfil)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|---|---|---|---|
| 1.0 | 2026-12-14 | reversa-spec-sdd | Criação inicial da spec de autenticação e perfil |


---

## Relatório de Avaliação (spec_scorer.py)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma pendência estrutural (resolver `OQ-01` e `OQ-02` antes do `/reversa-plan`)
