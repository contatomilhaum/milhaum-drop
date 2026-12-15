# Contrato: API HTTP de Autenticação, Sessão e Perfil

> Identificador: `001-user-authentication`
> Tipo: HTTP REST (Next.js App Router Route Handlers `/api/auth/*` e `/api/profile/*`)
> Data: `2026-12-14`

## 1. Convenções gerais

- **Formato:** `application/json; charset=utf-8` (exceto redirects de OAuth).
- **Sessão:** Cookie `milhaum_session` com flags `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (em produção), validade `Max-Age=2592000` (30 dias deslizantes).
- **Erros padronizados:** `{ "error": { "code": "<CODIGO>", "message": "<mensagem amigável em pt-BR>", "field": "<opcional>" } }`.
- **Segurança:** `password_hash` e hashes de token nunca são retornados.

---

## 2. Endpoints de Autenticação (`/api/auth/*`)

### 2.1 `POST /api/auth/register` (RF-01, RF-09)
- **Request:** `{ "name": "string", "email": "string", "password": "string (>= 8 chars)" }`
- **Responses:**
  - `201 Created` + `Set-Cookie: milhaum_session=...`: `{ "user": { "id", "name", "email", "accessTier": "DEMO", "profileCompleted": false } }`
  - `400 Bad Request`: campos inválidos ou senha < 8 caracteres.
  - `409 Conflict`: e-mail já cadastrado (`EMAIL_ALREADY_EXISTS`).
- **Idempotência / Concorrência:** Constraint `UNIQUE(email)` no PostgreSQL garante que cliques simultâneos criem apenas 1 registro (o segundo recebe `409`).

### 2.2 `POST /api/auth/login` (RF-03)
- **Request:** `{ "email": "string", "password": "string" }`
- **Responses:**
  - `200 OK` + `Set-Cookie: milhaum_session=...`: `{ "user": { "id", "name", "email", "accessTier", "profileCompleted" } }`
  - `401 Unauthorized`: credenciais inválidas (inclusive quando a conta possui apenas `google_sub` sem `password_hash`, sem vazar existência/método na resposta de senha inválida, apenas mensagem genérica de credenciais inválidas ou bloqueio).
  - `429 Too Many Requests`: mais de 5 falhas em 15 minutos no mesmo e-mail ou IP anonimizado; retorna `{ "error": { "code": "RATE_LIMITED", "message": "...", "retryAfterSeconds": number } }` + header `Retry-After`.

### 2.3 `POST /api/auth/logout` (RF-07)
- **Request:** Cookie `milhaum_session` válido (ou ausente, operando de forma idempotente).
- **Responses:**
  - `200 OK` + `Set-Cookie: milhaum_session=; Max-Age=0`: remove o registro correspondente em `sessions` e registra evento `LOGOUT`.

### 2.4 `GET /api/auth/session` (RF-03, RF-09)
- **Request:** Cookie `milhaum_session`.
- **Responses:**
  - `200 OK`: `{ "authenticated": true, "user": { "id", "name", "email", "accessTier", "profileCompleted", "temCpf" } }` (renova `expires_at` de forma deslizante para +30 dias se elegível).
  - `401 Unauthorized`: `{ "authenticated": false }`.
- **Meta de latência:** P95 < 400 ms.

### 2.5 `GET /api/auth/google` e `GET /api/auth/google/callback` (RF-02)
- **`GET /api/auth/google`:** Gera `state` e `code_verifier` (PKCE), grava em cookies temporários `HttpOnly` (10 min) e redireciona (`302`) para autorização do Google.
- **`GET /api/auth/google/callback`:**
  - Valida `state`, troca `code` por token com timeout de 10 s.
  - Se o usuário cancelar (`error=access_denied`), `state` falhar ou ocorrer timeout/5xx: redireciona para `/login?error=google_auth_failed` sem criar usuário parcial.
  - Se válido e `email_verified = true`: busca por `google_sub` ou `email`; vincula `google_sub` se e-mail local existir; cria novo `User` (`password_hash = null`, `accessTier = DEMO`) caso inédito; cria `Session` de 30 dias e redireciona (`302`) para `/`.

### 2.6 `POST /api/auth/forgot-password` (RF-04)
- **Request:** `{ "email": "string" }`
- **Regras:** Cooldown de 60 segundos por e-mail e máximo de 3 envios em janela de 60 minutos (`PasswordResetQuota`).
- **Responses:**
  - `200 OK`: `{ "message": "Se o e-mail estiver cadastrado, você receberá instruções em instantes." }` (resposta neutra sempre que dentro da cota).
    - Se conta possui senha local: gera `PasswordResetToken` (validade 30 min) e envia link via Resend (timeout 10 s).
    - Se conta foi criada exclusivamente via Google (`password_hash === null`): NÃO cria token nem senha local; envia e-mail orientando entrar via "Continuar com Google".
  - `429 Too Many Requests`: se exceder cooldown de 60 s ou limite de 3 solicitações em 60 minutos (`Retry-After`).

### 2.7 `POST /api/auth/reset-password` (RF-04)
- **Request:** `{ "token": "string", "newPassword": "string (>= 8 chars)" }`
- **Responses:**
  - `200 OK`: atualiza `password_hash`, marca `used_at = now()` atomicamente (e rejeita conta sem senha local), invalida sessões antigas ou exige novo login conforme fluxo.
  - `400 Bad Request` / `410 Gone`: token expirado (> 30 min), inválido ou já utilizado (`TOKEN_INVALID_OR_EXPIRED`).

---

## 3. Endpoints de Perfil e Trava `CompletarPerfil` (`/api/profile/*`)

### 3.1 `GET /api/profile/completeness` (RF-06)
- **Auth:** Obrigatória (`401` se não autenticado).
- **Response `200 OK`:**
  ```json
  {
    "temCpf": false,
    "profileCompleted": false,
    "accessTier": "DEMO",
    "missingFields": ["cpf", "phone", "birthDate", "addressZip", "addressStreet", "addressNumber", "addressNeighborhood", "addressCity", "addressState"]
  }
  ```

### 3.2 `GET /api/profile` e `PUT /api/profile` (RF-05)
- **Auth:** Obrigatória (`401` se não autenticado).
- **`GET /api/profile`:** Retorna dados atuais do perfil (`name`, `email`, `cpf`, `phone`, `birthDate`, campos de `address`, `profileCompleted`, `accessTier`, `hasPassword`).
- **`PUT /api/profile`:**
  - **Request:** `{ "name", "cpf", "phone", "birthDate", "address": { "zip", "street", "number", "complement?", "neighborhood", "city", "state" } }`
  - **Validações:** CPF normalizado (11 dígitos + dígitos verificadores válidos), telefone válido, `birthDate` válida no passado, CEP (8 dígitos), campos obrigatórios de endereço não vazios.
  - **Responses:**
    - `200 OK`: persiste dados, define `profileCompleted = true`, grava `PROFILE_COMPLETED` em `AuthAuditLog` e retorna perfil atualizado.
    - `400 Bad Request`: campo obrigatório ausente ou CPF inválido (`field: "cpf"`).
    - `409 Conflict`: CPF já vinculado a outra conta (`CPF_ALREADY_EXISTS`, `field: "cpf"`).
