# Diagrama C4 — Contexto (`milhaum`)

> Gerado pelo **Arquiteto** (`/reversa`, nível `essencial`).

```mermaid
flowchart TB
    Seller["👤 Seller / Vendedor Online<br/>Gerencia catálogo, anúncios, lojas e dropshipping"]
    Milhaum["🧩 Sistema milhaum<br/>(Next.js 15 App Router + TypeScript + PostgreSQL)<br/>Gestão multicanal de vendas, produtos, anúncios e catálogo"]

    Google["🔐 Google OAuth 2.0<br/>Autenticação PKCE S256"]
    Resend["✉️ Resend API<br/>E-mails transacionais de redefinição de senha"]
    ML["🛒 Mercado Livre API<br/>OAuth 2.0 + PKCE + Perfil do Seller"]
    Shopee["🛍️ Shopee Partner API<br/>OAuth HMAC-SHA256 + Perfil da Loja"]
    TikTok["🎵 TikTok Shop API<br/>OAuth HMAC-SHA256 + Perfil da Loja"]
    Blob["☁️ Vercel Blob Storage<br/>Hospedagem de imagens (products/ e dropshipping/)"]
    Neon["🗄️ PostgreSQL (Neon)<br/>Persistência transacional via Prisma ORM"]

    Seller -->|"HTTPS / Navegador & PWA"| Milhaum
    Milhaum -->|"HTTPS / OAuth 2.0 PKCE"| Google
    Milhaum -->|"HTTPS / REST JSON"| Resend
    Milhaum -->|"HTTPS / OAuth 2.0 + Resiliência"| ML
    Milhaum -->|"HTTPS / HMAC-SHA256 REST"| Shopee
    Milhaum -->|"HTTPS / HMAC-SHA256 REST"| TikTok
    Milhaum -->|"HTTPS / PUT Blob REST (x-api-version 7)"| Blob
    Milhaum -->|"TCP / Prisma Client"| Neon
```

## Relacionamentos Externos Principais

| Sistema Externo | Protocolo / Formato | Autenticação | Uso no `milhaum` | Confiança |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL (Neon)** | PostgreSQL via Prisma (`6.16.2`) | `DATABASE_URL` | Persistência das 18 tabelas de domínio e auditoria | 🟢 CONFIRMADO |
| **Google OAuth 2.0** | HTTPS / Form + JSON | `GOOGLE_CLIENT_ID` / `SECRET` + PKCE | Login social e vinculação automática por e-mail verificado | 🟢 CONFIRMADO |
| **Resend** | HTTPS REST JSON | Bearer `RESEND_API_KEY` | Envio de links de recuperação de senha e aviso Google-only | 🟢 CONFIRMADO |
| **Mercado Livre** | HTTPS REST + PKCE S256 | `ML_CLIENT_ID` / `SECRET` + OAuth tokens | Conexão OAuth de contas de seller e refresh automático | 🟢 CONFIRMADO |
| **Shopee** | HTTPS REST + HMAC-SHA256 | `SHOPEE_PARTNER_ID` / `KEY` + OAuth tokens | Conexão OAuth de lojas Shopee e refresh automático | 🟢 CONFIRMADO |
| **TikTok Shop** | HTTPS REST + HMAC-SHA256 | `TIKTOK_SHOP_APP_KEY` / `SECRET` | Conexão OAuth de lojas TikTok Shop e refresh automático | 🟢 CONFIRMADO |
| **Vercel Blob** | HTTPS PUT (`blob.vercel-storage.com`) | Bearer `BLOB_READ_WRITE_TOKEN` | Armazenamento de imagens nas pastas `products/` e `dropshipping/` (fallback local em `public/uploads/` fora de produção) | 🟢 CONFIRMADO |
