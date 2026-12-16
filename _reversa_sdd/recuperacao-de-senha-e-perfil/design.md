# Recuperação de Senha e Perfil — Design Técnico

> Especificação executável gerada pelo Redator (`/reversa`, nível `essencial`). Foca no **COMO** a unit `recuperacao-de-senha-e-perfil` funciona.

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/auth/forgot-password` | `{ email }` | `{ message }` | 200, 400, 429 |
| POST | `/api/auth/reset-password` | `{ token, newPassword }` | `{ message }` | 200, 400, 410 |
| GET | `/api/profile` | Sessão cookie | `{ profile: ProfileDetailDto }` | 200, 401, 404 |
| PUT | `/api/profile` | `updateProfileSchema` | `{ profile: ProfileDetailDto }` | 200, 400, 401, 409 |
| GET | `/api/profile/completeness` | Sessão cookie | `ProfileCompletenessDto` | 200, 401 |

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `PasswordResetService.requestReset` | `(rawInput, ipAnonymized)` | `Promise<{ message: string }>` | Consome cota antes do lookup |
| `PasswordResetService.confirmReset` | `(rawInput, ipAnonymized)` | `Promise<{ message: string }>` | Consome token + revoga sessões |
| `ProfileService.getCompleteness` | `(userId)` | `Promise<ProfileCompletenessDto>` | Lista `missingFields` |
| `ProfileService.updateProfile` | `(userId, rawInput, ipAnonymized)` | `Promise<ProfileDetailDto>` | Normaliza CPF/CEP/UF |
| `ProfileService.assertActiveSubscription` | `({ accessTier })` | `void` | Lança 403 `SUBSCRIPTION_REQUIRED` se `DEMO` |

## Fluxo Principal
1. **Solicitação de Reset (`password-reset.service.ts`):** Valida `forgotPasswordSchema`, normaliza e-mail, verifica cota em `PasswordResetQuota` (`consumePasswordResetQuota`), gera token opaco de 32 bytes (armazenado como `SHA-256` com expiração de 30 min), envia link `<APP_URL>/recuperar-senha?token=...` via `EmailSender` e audita `PASSWORD_RESET_REQUESTED`. 🟢
2. **Confirmação de Reset (`password-reset.service.ts`):** Valida `resetPasswordSchema`, busca token por `sha256Hex`, confirma uso único/expiração, gera novo hash `scrypt`, consome token + atualiza senha atomicamente, apaga todas as `Session` do usuário (`deleteAllUserSessions`) e audita `PASSWORD_RESET_COMPLETED`. 🟢
3. **Perfil e Completude (`profile.service.ts`):** `getMissingProfileFields` avalia 9 campos obrigatórios (`cpf`, `phone`, `birthDate`, `addressZip`, `addressStreet`, `addressNumber`, `addressNeighborhood`, `addressCity`, `addressState`); `updateProfile` normaliza dígitos e verifica unicidade de CPF antes de salvar `profileCompleted: true`. 🟢

## Fluxos Alternativos
- **Conta Google-only no reset:** Envia e-mail informativo `"Como acessar sua conta no milhaum"` e registra `PASSWORD_RESET_GOOGLE_ONLY_NOTICE`, evitando criação de senha local indevida. 🟢
- **Conflito de consumo concorrente do token:** Caso duas chamadas simultâneas tentem consumir o mesmo token, `consumePasswordResetTokenAndUpdatePassword` retorna falso para a segunda, disparando HTTP 410 `TOKEN_INVALID_OR_EXPIRED`. 🟢

## Dependências
- `ResendEmailSender` (`src/lib/email/resend.ts`) — entrega transacional com `idempotencyKey`.
- `RateLimitService` — cota `PasswordResetQuota`.
- `requireApiSession` / `setSessionCookie` — autenticação e refresh deslizante em `/api/profile/*`.

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Consumir cota por `emailHash` mesmo para e-mails inexistentes evita enumeração por timing/cota | `src/modules/auth/password-reset.service.ts:36-38` | 🟢 |
| Normalização de CPF/CEP/telefone armazenada apenas em dígitos; UF convertida em maiúsculas | `src/modules/auth/validators.ts`, `profile.service.ts` | 🟢 |
| Trava centralizada `assertActiveSubscription` (`RF-09`) separada no `ProfileService` | `src/modules/auth/profile.service.ts:154-163` | 🟢 |

## Estado Interno
- **`PasswordResetToken`:** `tokenHash`, `expiresAt`, `usedAt` (nulo até consumo). 🟢
- **`PasswordResetQuota`:** `emailHash` (PK), `requestCount`, `windowStartedAt`, `lastSentAt`. 🟢
- **`User`:** `cpf`, `phone`, `birthDate`, campos `address*`, `profileCompleted` (`boolean`), `accessTier`. 🟢

## Observabilidade
- Eventos registrados em `AuthAuditLog`: `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_GOOGLE_ONLY_NOTICE`, `PASSWORD_RESET_COMPLETED`, `PROFILE_UPDATED`. 🟢

## Riscos e Lacunas
- 🔴 **Promoção de assinatura (`DEMO` → `ACTIVE`):** Não existe ainda endpoint ou fluxo de billing implementado no código para alterar `accessTier` para `ACTIVE`.
