import { appRouter } from "@shared/trpc";
import * as trpcExpress from "@trpc/server/adapters/express";
import express from "express";

/**
 * Creates and configures the Express application instance.
 * Usage: called by the server bootstrap to expose TRPC and root routes.
 * Limits: wires only `/trpc` and `/hello` routes.
 * @returns Configured Express app.
 */
export function createApp() {
  const app = express();

  app.use(
    "/trpc",
    trpcExpress.createExpressMiddleware({
      router: appRouter,
    }),
  );

  app.get("/hello", (_req, res) => {
    res.send(() => ({ message: "Hello API" }));
  });

  return app;
}
