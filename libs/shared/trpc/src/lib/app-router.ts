import { healthRoute } from './routes/health.route';
import { t } from './trpc';

export const appRouter = t.router({
  health: healthRoute,
});

export type AppRouter = typeof appRouter;
