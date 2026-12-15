import { ResendEmailSender } from "@/lib/email/resend";
import { AuditService } from "./audit.service";
import { AuthService } from "./auth.service";
import {
  GoogleOAuthService,
  HttpGoogleOAuthClient,
} from "./google-oauth.service";
import { PasswordResetService } from "./password-reset.service";
import { PrismaAuthRepository } from "./prisma-auth.repository";
import { ProfileService } from "./profile.service";
import { RateLimitService } from "./rate-limit.service";
import { SessionService } from "./session.service";

export function createAuthModule() {
  const repo = new PrismaAuthRepository();
  const auditService = new AuditService(repo);
  const rateLimitService = new RateLimitService(repo);
  const sessionService = new SessionService(repo);
  const emailSender = new ResendEmailSender();
  const googleClient = new HttpGoogleOAuthClient();

  return {
    repo,
    auditService,
    rateLimitService,
    sessionService,
    authService: new AuthService(
      repo,
      sessionService,
      rateLimitService,
      auditService
    ),
    passwordResetService: new PasswordResetService(
      repo,
      rateLimitService,
      emailSender,
      auditService
    ),
    googleOAuthService: new GoogleOAuthService(
      repo,
      googleClient,
      sessionService,
      auditService
    ),
    profileService: new ProfileService(repo, auditService),
  };
}
