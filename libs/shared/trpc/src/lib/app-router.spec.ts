import { appRouter } from './app-router';
import { describe, expect, it } from 'vitest';

describe('appRouter health procedures', () => {
  it('returns health status payload', async () => {
    const caller = appRouter.createCaller({});
    const result = await caller.health.status();

    expect(result).toMatchObject({
      message: 'gourmy-api is reachable via tRPC',
    });
    expect(result.timestamp).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });

  it('returns runtime statistics payload', async () => {
    const caller = appRouter.createCaller({});
    const result = await caller.health.serverStats();

    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(result.uptimeSeconds)).toBe(true);
    expect(result.memory.rss).toBeGreaterThanOrEqual(0);
    expect(result.memory.heapTotal).toBeGreaterThanOrEqual(0);
    expect(result.memory.heapUsed).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});
