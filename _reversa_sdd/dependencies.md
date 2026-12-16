# Dependências do Projeto — milhaum

> Gerado por **reversa-scout** em `2026-12-16`
> Fonte: `package.json` (gerenciador de pacotes: `npm`)

## 1. Dependências de Produção

| Pacote | Versão (`package.json`) | Papel no sistema |
|---|---|---|
| `next` | `^15.5.4` | Framework Web App Router (SSR, Route Handlers, PWA) |
| `react` | `^19.1.1` | Biblioteca de interface de usuário |
| `react-dom` | `^19.1.1` | Renderização DOM React |
| `@prisma/client` | `^6.16.2` | ORM de acesso ao banco PostgreSQL |
| `zod` | `^3.25.76` | Validação de schemas, DTOs e variáveis de ambiente |
| `exceljs` | `^4.4.0` | Leitura e geração de planilhas `.xlsx` para importação de produtos |

## 2. Dependências de Desenvolvimento

| Pacote | Versão (`package.json`) | Papel no sistema |
|---|---|---|
| `typescript` | `^5.9.2` | Tipagem estática (`tsc --noEmit`) |
| `prisma` | `^6.16.2` | CLI de schema, migrações e geração de cliente |
| `vitest` | `^3.2.4` | Executor de testes unitários e de integração |
| `tailwindcss` | `^4.1.13` | Framework CSS utilitário |
| `@tailwindcss/postcss` | `^4.1.13` | Plugin PostCSS do Tailwind v4 |
| `@types/node` | `^24.0.0` | Tipagens Node.js |
| `@types/react` | `^19.1.13` | Tipagens React |
| `@types/react-dom` | `^19.1.10` | Tipagens React DOM |

## 3. Scripts Definidos (`package.json`)

| Script | Comando | Uso |
|---|---|---|
| `dev` | `next dev` | Servidor de desenvolvimento |
| `build` | `prisma generate && next build` | Build de produção |
| `postinstall` | `prisma generate` | Geração automática do Prisma Client pós-instalação |
| `start` | `next start` | Servidor de produção |
| `typecheck` | `tsc --noEmit` | Checagem de tipos TypeScript |
| `test` | `vitest run` | Execução única da suíte de testes |
| `test:watch` | `vitest` | Execução contínua em modo observação |
