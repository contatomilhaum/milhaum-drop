import { AnalyticsService } from "./analytics.service";
import { PrismaAnalyticsRepository } from "./prisma-analytics.repository";

export function createAnalyticsModule() {
  const repo = new PrismaAnalyticsRepository();
  return {
    repo,
    analyticsService: new AnalyticsService(repo),
  };
}

export * from "./calculations";
export * from "./export.service";
export * from "./timezone";
export * from "./types";
