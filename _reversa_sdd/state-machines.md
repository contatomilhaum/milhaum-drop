# Máquinas de Estado — `milhaum`

> Gerado pelo **Detetive** (`/reversa`, nível `essencial`). Cobre apenas entidades centrais com múltiplos estados explícitos em `prisma/schema.prisma` e `src/modules/`.

---

## 1. `MarketplaceConnection.status` (`MarketplaceConnectionStatus`)

Controlada por `MarketplaceOAuthService`, `MarketplaceTokenManager` e `MarketplaceConnectionService`.

```mermaid
stateDiagram-v2
    [*] --> ACTIVE : OAuth callback concluído (CONNECTED / RECONNECTED)
    ACTIVE --> SYNCING : Início de sincronização (reservado para módulos futuros)
    SYNCING --> ACTIVE : Sincronização finalizada
    ACTIVE --> REAUTH_REQUIRED : Refresh falha com MarketplaceTokenRevokedError ou refreshToken ausente
    REAUTH_REQUIRED --> ACTIVE : Novo callback OAuth do mesmo usuário e externalSellerId
    ACTIVE --> DISCONNECTED : Ação disconnect() confirmada (confirm = true)
    REAUTH_REQUIRED --> DISCONNECTED : Ação disconnect() confirmada (confirm = true)
    DISCONNECTED --> ACTIVE : Nova conexão OAuth da mesma loja pelo mesmo usuário (RECONNECTED)
```

### Regras das Transições
- **`ACTIVE` / `SYNCING`:** Impedem outro usuário do `milhaum` de conectar a mesma `(marketplace, externalSellerId)` (`RN-06`). 🟢 CONFIRMADO
- **`REAUTH_REQUIRED`:** Bloqueia emissão de `accessToken` com HTTP `409 MARKETPLACE_REAUTH_REQUIRED` e incrementa `reauthRequiredCount` exibido no shell/sidebar. 🟢 CONFIRMADO
- **`DISCONNECTED`:** Limpa credenciais em uso (`accessTokenEncrypted`, `refreshTokenEncrypted`) e libera a loja externa para poder ser vinculada por outro usuário. 🟢 CONFIRMADO

---

## 2. `CatalogListing.status` (`CatalogListingStatus`)

Controlada por `ListingService` em `src/modules/management/listing.service.ts`.

```mermaid
stateDiagram-v2
    [*] --> NOT_CONNECTED : createListing() (sempre nasce desconectado)
    NOT_CONNECTED --> CONNECTED : connectListingMock() / POST /api/management/listings/[id]/connect
    NOT_CONNECTED --> [*] : deleteListing() (soft delete via deletedAt)
    CONNECTED --> [*] : deleteListing() (soft delete via deletedAt)
```

- **Nota de escopo:** `NoopListingPublicationHook` ainda não executa publicação real em marketplaces externos; `CONNECTED` representa transição local preparada para integração futura. 🟢 CONFIRMADO

---

## 3. Tokens e Soft-Delete Auxiliares (Resumo)

- **`PasswordResetToken` / `MarketplaceOAuthState`:** `PENDING` (`usedAt = null`, `expiresAt > now`) → `CONSUMED` (`usedAt` preenchido atomicamente no consumo) ou `EXPIRED` (`expiresAt <= now`, rejeitado com HTTP `410` ou `400`). 🟢 CONFIRMADO
- **`InternalProduct`:** `ACTIVE` (`deletedAt = null`) → `DELETED` (`deletedAt != null` via `softDeleteProductAndUnlink`, removendo vínculos em `CatalogListingItem`). 🟢 CONFIRMADO
