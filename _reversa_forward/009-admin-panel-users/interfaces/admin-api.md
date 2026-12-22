# Contrato HTTP: API Administrativa (`/api/admin/**`)

> Identificador: `009-admin-panel-users`
> Data: `2026-12-22`
> Autenticação: Cookie `HttpOnly` `milhaum_session` + papel `role === "ADMIN"` validado no servidor.

## Regras transversais

- **Ausência de sessão / sessão expirada:** HTTP `401` `{ "error": { "code": "UNAUTHORIZED", "message": "..." } }`.
- **Usuário autenticado com `role === "USER"`:** HTTP `403` `{ "error": { "code": "FORBIDDEN", "message": "Acesso restrito a administradores." } }` + registro `ADMIN_ACCESS_DENIED` em `admin_audit_logs`.
- **Envelope de erro:** padrão `toErrorResponse` (`src/lib/http/error-response.ts`).
- **Dados jamais expostos em nenhum endpoint:** `passwordHash`, `googleSub`, tokens de sessão, tokens de reset, tokens cifrados de marketplaces.
- **Timeout operacional esperado:** consultas e mutações devem concluir bem abaixo de `5s` (`p95 <= 500 ms` para listagem até `10.000` usuários).

---

## 1. `GET /api/admin/overview`

Retorna os contadores consolidados da tela `/admin` (`RF-04`).

### Response `200 OK`
```json
{
  "totalUsers": 10,
  "activeTierUsers": 4,
  "demoTierUsers": 6,
  "adminUsers": 2
}
```

---

## 2. `GET /api/admin/users`

Listagem paginada de usuários sem PII sensível (`RF-05`, `RN-09`).

### Query Params
| Parâmetro | Tipo | Padrão | Regras |
|-----------|------|--------|--------|
| `q` | string | `""` | Trim, `0..120` caracteres, busca case-insensitive por `name` ou `email` |
| `accessTier` | enum | `"ALL"` | `"ALL" \| "DEMO" \| "ACTIVE"` |
| `role` | enum | `"ALL"` | `"ALL" \| "USER" \| "ADMIN"` |
| `page` | integer | `1` | `>= 1` |
| `pageSize` | integer | `20` | `10 \| 20 \| 50` |

### Response `200 OK`
```json
{
  "items": [
    {
      "id": "uuid",
      "name": "Maria Silva",
      "email": "maria@exemplo.com",
      "accessTier": "DEMO",
      "role": "USER",
      "profileCompleted": true,
      "temCpf": true,
      "createdAt": "2026-12-01T12:00:00.000Z",
      "updatedAt": "2026-12-10T15:30:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20,
  "totalPages": 1
}
```

### Erros
- `400 VALIDATION_ERROR`: parâmetros inválidos (ex.: `q` > 120 chars, `page < 1`).
- `401 UNAUTHORIZED` / `403 FORBIDDEN`.

---

## 3. `GET /api/admin/users/[id]`

Retorna o detalhe de um usuário com PII **mascarada por padrão** e contagens resumidas (`RF-06`, `RN-09`).

### Path Params
- `id`: UUID válido (`400 VALIDATION_ERROR` se inválido).

### Response `200 OK`
```json
{
  "id": "uuid",
  "name": "Maria Silva",
  "email": "maria@exemplo.com",
  "accessTier": "DEMO",
  "role": "USER",
  "profileCompleted": true,
  "temCpf": true,
  "hasPassword": true,
  "hasGoogle": false,
  "createdAt": "2026-12-01T12:00:00.000Z",
  "updatedAt": "2026-12-10T15:30:00.000Z",
  "counts": {
    "marketplaceConnections": 2,
    "catalogListings": 5,
    "supplierOrders": 1
  },
  "piiMasked": {
    "cpf": "***.***.***-01",
    "phone": "(**) *****-4321",
    "birthDate": "**/**/1992",
    "address": "São Paulo - SP (CEP *****-***)"
  }
}
```

### Erros
- `400 VALIDATION_ERROR`: `id` não é UUID.
- `404 USER_NOT_FOUND`: usuário inexistente.
- `401 UNAUTHORIZED` / `403 FORBIDDEN`.

---

## 4. `POST /api/admin/users/[id]/reveal-pii`

Entrega os valores integrais de PII do usuário alvo mediante gravação obrigatória em `admin_audit_logs` (`ADMIN_USER_PII_REVEALED`, sem valores brutos de PII no `metadata`) (`RF-11`, `RN-09`).

### Idempotência
- Cada chamada grava um evento de auditoria intencional (rastreamento de acesso a dados pessoais).

### Response `200 OK`
```json
{
  "userId": "uuid",
  "revealedAt": "2026-12-22T18:30:00.000Z",
  "cpf": "12345678901",
  "phone": "11987654321",
  "birthDate": "1992-05-14",
  "address": {
    "zip": "01001000",
    "street": "Praça da Sé",
    "number": "100",
    "complement": "Sala 2",
    "neighborhood": "Sé",
    "city": "São Paulo",
    "state": "SP"
  }
}
```

### Erros
- `400 VALIDATION_ERROR` / `404 USER_NOT_FOUND` / `401 UNAUTHORIZED` / `403 FORBIDDEN`.

---

## 5. `PATCH /api/admin/users/[id]/access-tier`

Altera o nível de assinatura (`DEMO` ↔ `ACTIVE`) com justificativa opcional (`RF-07`, `RN-02`, `RN-05`, `RN-06`).

### Request Body
```json
{
  "accessTier": "ACTIVE",
  "reason": "Pagamento confirmado manualmente"
}
```
- `accessTier`: `"DEMO" | "ACTIVE"` (obrigatório).
- `reason`: string opcional, trim, `<= 300` caracteres (`null` ou string vazia normalizados para `null`).

### Response `200 OK`
```json
{
  "id": "uuid",
  "accessTier": "ACTIVE",
  "previousAccessTier": "DEMO",
  "changed": true,
  "updatedAt": "2026-12-22T18:30:00.000Z"
}
```

### Idempotência
- Se o usuário já possuir o `accessTier` solicitado, retorna `200 OK` com `"changed": false` sem gravar evento duplicado de alteração.

### Erros
- `400 VALIDATION_ERROR` / `404 USER_NOT_FOUND` / `401 UNAUTHORIZED` / `403 FORBIDDEN`.

---

## 6. `PATCH /api/admin/users/[id]/role`

Altera o papel (`USER` ↔ `ADMIN`) de outro usuário dentro de transação isolada protegendo auto-rebaixamento e último administrador (`RF-08`, `RN-04`, `RN-05`, `RN-06`).

### Request Body
```json
{
  "role": "ADMIN",
  "reason": "Novo operador da equipe"
}
```
- `role`: `"USER" | "ADMIN"` (obrigatório).
- `reason`: string opcional, trim, `<= 300` caracteres.

### Response `200 OK`
```json
{
  "id": "uuid",
  "role": "ADMIN",
  "previousRole": "USER",
  "changed": true,
  "updatedAt": "2026-12-22T18:30:00.000Z"
}
```

### Idempotência
- Se `previousRole === role`, retorna `200 OK` com `"changed": false` sem erro e sem duplicar auditoria.

### Erros
- `409 SELF_DEMOTION_NOT_ALLOWED`: administrador tentando alterar o próprio papel de `ADMIN` para `USER`.
- `409 LAST_ADMIN_PROTECTED`: operação deixaria `0` administradores na plataforma (ou conflito concorrente detectado na transação).
- `400 VALIDATION_ERROR` / `404 USER_NOT_FOUND` / `401 UNAUTHORIZED` / `403 FORBIDDEN`.
