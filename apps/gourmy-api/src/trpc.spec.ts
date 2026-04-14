import { appRouter } from "@shared/trpc";
import { describe, expect, it } from "vitest";

describe("gourmy-api trpc", () => {
  it("exposes the health status procedure", async () => {
    const caller = appRouter.createCaller({});
    const payload = await caller.health.status();

    expect(payload.message).toBe("gourmy-api is reachable via tRPC");
    expect(typeof payload.timestamp).toBe("string");
  });

  it("exposes server stats", async () => {
    const caller = appRouter.createCaller({});
    const payload = await caller.health.serverStats();

    expect(payload.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(payload.memory.rss).toBeGreaterThan(0);
    expect(typeof payload.timestamp).toBe("string");
  });
});
