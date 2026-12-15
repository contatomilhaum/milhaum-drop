# Contrato Externo: Google OAuth 2.0 e API Transacional Resend

> Identificador: `001-user-authentication`
> Tipo: HTTP externo (OAuth 2.0 + REST API)
> Data: `2026-12-14`

## 1. Google Identity / OAuth 2.0 (RF-02)

- **Endpoints consumidos:**
  - Autorização: `https://accounts.google.com/o/oauth2/v2/auth`
  - Troca de código por token: `https://oauth2.googleapis.com/token`
  - Leitura de perfil / `userinfo`: `https://openidconnect.googleapis.com/v1/userinfo`
- **Escopos mínimos solicitados:** `openid email profile`
- **Segurança do fluxo:**
  - `PKCE` (`code_challenge_method=S256`) + `state` aleatório de 32 bytes armazenados em cookie `HttpOnly` de vida curta (10 minutos).
  - Aceitar vinculação automática apenas quando `email_verified === true`.
- **Timeouts e falhas:**
  - Timeout por chamada HTTP: **10.000 ms** via `AbortController`.
  - Cancelamento (`error=access_denied`), timeout ou HTTP 5xx do Google abortam o fluxo sem gravar usuário parcial e redirecionam para `/login` com mensagem amigável orientando usar e-mail/senha ou tentar novamente.

---

## 2. Serviço de E-mail Transacional — Resend API (RF-04)

- **Endpoint consumido:** `POST https://api.resend.com/emails`
- **Autenticação:** `Authorization: Bearer ${RESEND_API_KEY}`
- **Casos de envio:**
  1. **Redefinição de senha (conta com senha local):** Envia link `${APP_URL}/recuperar-senha?token=<rawToken>` com aviso de validade de 30 minutos.
  2. **Orientação Google-only (conta criada exclusivamente via Google):** Envia orientação clara informando que a conta usa login social com Google ("Continuar com Google") e não possui senha local.
- **Timeouts, idempotência e falhas:**
  - Timeout por chamada HTTP: **10.000 ms** via `AbortController`.
  - Enviar header `Idempotency-Key` derivado do ID da solicitação ou janela/minuto para evitar e-mails duplicados em retentativas.
  - Em caso de indisponibilidade/timeout da Resend, registrar erro técnico no log (sem expor PII) e responder falha controlada ou aviso para tentar novamente após 5 minutos conforme `_reversa_sdd/sdd/user-authentication.md#10-integrações-e-dependências`.
  - Em ambiente de desenvolvimento sem `RESEND_API_KEY`, utilizar adaptador de log/preview seguro local para não bloquear testes automatizados ou QA manual.
