# Autenticação e Sessão

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **QUE** a unit `autenticacao-e-sessao` entrega.

## Visão Geral
Permite que sellers criem contas por e-mail/senha ou Google OAuth 2.0 PKCE, autentiquem-se com proteção contra força bruta e mantenham sessão persistente em cookie HTTP-only com renovação deslizante e logout explícito.

## Responsabilidades
- Cadastrar novas contas locais com hash `scrypt` e `accessTier = "DEMO"` inicial. 🟢
- Autenticar usuários locais validando credenciais e aplicando rate limit por e-mail e IP. 🟢
- Orquestrar login social via Google OAuth 2.0 com PKCE S256 e vinculação automática por e-mail verificado. 🟢
- Emitir, validar, renovar por janela deslizante e revogar sessões opacas armazenadas por hash SHA-256. 🟢
- Proteger rotas Server Component (`requirePageSession`) e Route Handlers (`requireApiSession`). 🟢

## Regras de Negócio
- Todo e-mail é normalizado com `trim().toLowerCase()` antes de persistir ou consultar (`validators.ts:4-6`). 🟢
- Todo usuário recém-criado (cadastro local ou Google OAuth) nasce com `accessTier = "DEMO"` (`auth.service.ts`, `google-oauth.service.ts:252`). 🟢
- Contas criadas exclusivamente com Google (`passwordHash === null`) são bloqueadas no login por senha local com orientação para entrar via Google (`auth.service.ts`). 🟢
- O login Google rejeita perfis sem e-mail verificado (`emailVerified === false`) com HTTP 403 `GOOGLE_EMAIL_NOT_VERIFIED` (`google-oauth.service.ts:221-232`). 🟢
- Se um usuário local já existir com o mesmo e-mail verificado do Google, o sistema vincula `googleSub` à conta existente (`GOOGLE_LINKED`) em vez de duplicar usuário (`google-oauth.service.ts:238-246`). 🟢
- Após mais de 5 tentativas inválidas de login em janela de 15 minutos, o acesso é bloqueado por 15 minutos por chave de e-mail e IP anonimizado (`rate-limit.service.ts:5-89`). 🟢
- A sessão dura 30 dias em `milhaum_session` e realiza sliding refresh sempre que `lastSeenAt` ultrapassar 1 hora (`session.service.ts`). 🟢
- Rotas de página sem sessão válida redirecionam para `/login`; rotas de API respondem HTTP 401 `UNAUTHORIZED` (`require-session.ts:26-60`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Cadastro local por nome (2–150 chars), e-mail válido e senha (8–128 chars) | Must | Cria `User`, sessão inicial, cookie `milhaum_session` e retorna `PublicUserDto` |
| RF-02 | Login local por e-mail e senha | Must | Verifica rate limit, valida `verifyPassword`, reseta falhas e cria sessão |
| RF-03 | Login via Google OAuth 2.0 PKCE S256 | Should | Gera `authorizationUrl` com `state` + `codeChallenge`, valida callback e cria sessão |
| RF-04 | Sessão persistente com sliding refresh e guarda Server/API | Must | `getServerSession`/`requireApiSession` validam SHA-256 do token e estendem TTL após 1h |
| RF-05 | Encerramento explícito de sessão (`logout`) | Must | Revoga sessão em banco, remove cookie e registra auditoria `LOGOUT` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Performance | Timeout de 10s na troca de código e leitura de perfil no Google OAuth | `src/modules/auth/google-oauth.service.ts:10,75-76` | 🟢 |
| Segurança | Hash de senha com `scrypt` (64 bytes, salt 16 bytes) + `timingSafeEqual`; tokens de sessão em `SHA-256` | `src/lib/crypto/passwords.ts:5-49` | 🟢 |
| Segurança | Proteção contra força bruta com janela de 15 min e máximo de 5 falhas (`RATE_LIMITED` HTTP 429 + `Retry-After`) | `src/modules/auth/rate-limit.service.ts:5-48` | 🟢 |
| Segurança | Bloqueio automático em produção se `SESSION_SECRET` estiver ausente | `src/lib/env.ts:57-66` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um visitante informando nome, e-mail inédito e senha entre 8 e 128 caracteres
Quando submeter o cadastro em POST /api/auth/register
Então a conta é criada com accessTier "DEMO", a sessão de 30 dias é gravada em cookie httpOnly e retorna HTTP 201

Dado um usuário com 6 tentativas consecutivas de senha incorreta em menos de 15 minutos
Quando tentar realizar login novamente em POST /api/auth/login
Então a API bloqueia a requisição com HTTP 429 RATE_LIMITED e cabeçalho Retry-After

Dado uma conta criada apenas via Google (passwordHash nulo)
Quando o usuário tentar autenticar com e-mail e senha
Então o login local falha orientando a clicar em "Continuar com Google"

Dado uma sessão válida cuja última atividade (lastSeenAt) ocorreu há mais de 1 hora
Quando uma rota autenticada consultar validateAndRefreshSession
Então o vencimento da sessão é renovado por mais 30 dias
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Cadastro e Login local + Sessão deslizante (RF-01, RF-02, RF-04) | Must | Caminho crítico exigido por todos os demais módulos do sistema |
| Proteção contra força bruta e Logout (RF-05) | Must | Requisito central de segurança de acesso sem fallback |
| Google OAuth 2.0 PKCE (RF-03) | Should | Método alternativo de entrada com fallback explícito para e-mail/senha quando não configurado |

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/modules/auth/auth.service.ts` | `AuthService` | 🟢 |
| `src/modules/auth/session.service.ts` | `SessionService` | 🟢 |
| `src/modules/auth/google-oauth.service.ts` | `GoogleOAuthService`, `HttpGoogleOAuthClient` | 🟢 |
| `src/modules/auth/rate-limit.service.ts` | `RateLimitService` | 🟢 |
| `src/modules/auth/validators.ts` | `registerSchema`, `loginSchema`, `normalizeEmail` | 🟢 |
| `src/lib/crypto/passwords.ts` | `hashPassword`, `verifyPassword`, `sha256Hex` | 🟢 |
| `src/lib/auth/require-session.ts` | `getServerSession`, `requirePageSession`, `requireApiSession` | 🟢 |
