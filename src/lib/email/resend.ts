import { getEnv } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

const RESEND_TIMEOUT_MS = 10_000;

export class ResendEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    const env = getEnv();
    if (!env.RESEND_API_KEY) {
      // Modo desenvolvimento/local sem chave configurada: registra apenas metadado seguro sem vazar tokens em produção.
      if (env.NODE_ENV !== "production") {
        console.info(
          `[EmailMock] subject="${message.subject}" idempotency="${message.idempotencyKey ?? "none"}"`
        );
        return;
      }
      throw new Error("RESEND_API_KEY não configurada em produção.");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          ...(message.idempotencyKey
            ? { "Idempotency-Key": message.idempotencyKey }
            : {}),
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Falha ao enviar e-mail pela Resend (HTTP ${response.status}).`);
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
