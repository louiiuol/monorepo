import { t } from '../trpc';

export const healthRoute = t.router({
  status: t.procedure.query(() => {
    return {
      message: 'gourmy-api is reachable via tRPC',
      timestamp: new Date().toISOString(),
    };
  }),
  serverStats: t.procedure.query(() => {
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
