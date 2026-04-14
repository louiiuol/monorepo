import { healthRoute } from "./routes/health.route";
import { t } from "./trpc";

/**
 * Defines the root router for the application, aggregating all sub-routers.
 * Usage: imported by the server to handle all TRPC requests.
 * Limits: currently includes only the health route for now; can be extended with more routes.
 */
export const appRouter = t.router({
  health: healthRoute,
});

export type AppRouter = typeof appRouter;
