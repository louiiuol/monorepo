import { t } from '../trpc';

/**
 * Exposes API health and runtime diagnostics procedures.
 * Usage: use `health.status` for lightweight reachability checks and `health.serverStats` for process metrics.
 * Limits: no authentication on this route, payload intentionally remains minimal, and no business state is exposed.
 */
export const healthRoute = t.router({
  status: t.procedure
    .meta({
      description: "Lightweight API connectivity check with current server timestamp.",
    })
    .query(() => {
      return {
        message: 'gourmy-api is reachable via tRPC',
        timestamp: new Date().toISOString(),
      };
    }),
  serverStats: t.procedure
    .meta({
      description: "Runtime diagnostics snapshot including uptime and process memory usage.",
    })
    .query(() => {
      const memoryUsage = process.memoryUsage();

      return {
        uptimeSeconds: Math.floor(process.uptime()),
        memory: {
          rss: memoryUsage.rss,
          heapTotal: memoryUsage.heapTotal,
          heapUsed: memoryUsage.heapUsed,
        },
        timestamp: new Date().toISOString(),
      };
    }),
});
