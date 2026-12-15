import { z } from "zod";

const optionalBooleanFlag = z
  .enum(["true", "false"])
  .optional()
  .transform((val) => val === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().optional(),
  SESSION_SECRET: z
    .string()
    .min(32, "SESSION_SECRET deve ter pelo menos 32 caracteres")
    .optional(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("milhaum <no-reply@milhaum.com.br>"),
  MARKETPLACE_ENCRYPTION_KEY: z.string().optional(),
  ENABLE_ML: optionalBooleanFlag,
  ENABLE_SHOPEE: optionalBooleanFlag,
  ENABLE_TIKTOK_SHOP: optionalBooleanFlag,
  ML_CLIENT_ID: z.string().optional(),
  ML_CLIENT_SECRET: z.string().optional(),
  SHOPEE_PARTNER_ID: z.string().optional(),
  SHOPEE_PARTNER_KEY: z.string().optional(),
  TIKTOK_SHOP_APP_KEY: z.string().optional(),
  TIKTOK_SHOP_APP_SECRET: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      `Variáveis de ambiente inválidas: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`
    );
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}

export function getSessionSecret(): string {
  const env = getEnv();
  if (env.SESSION_SECRET) {
    return env.SESSION_SECRET;
  }
  if (env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET obrigatório em produção");
  }
  return "dev-insecure-session-secret-change-before-production";
}

const DEV_FALLBACK_MARKETPLACE_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

export function getMarketplaceEncryptionKey(): string {
  const env = getEnv();
  if (env.MARKETPLACE_ENCRYPTION_KEY) {
    return env.MARKETPLACE_ENCRYPTION_KEY;
  }
  if (env.NODE_ENV === "production") {
    throw new Error("MARKETPLACE_ENCRYPTION_KEY obrigatória em produção");
  }
  return DEV_FALLBACK_MARKETPLACE_KEY;
}
