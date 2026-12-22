import type { ReactNode } from "react";
import { AnalyticsPrivacyProvider } from "@/components/analytics/AnalyticsPrivacyContext";

export default function AnaliticoLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AnalyticsPrivacyProvider>{children}</AnalyticsPrivacyProvider>;
}
