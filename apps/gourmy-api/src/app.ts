import * as trpcExpress from '@trpc/server/adapters/express';
import express from 'express';
import { appRouter } from '@shared/trpc';

export function getRootPayload() {
  return { message: 'Hello API' };
}

export function createApp() {
  const app = express();

  app.use(
    '/trpc',
    trpcExpress.createExpressMiddleware({
      router: appRouter,
    })
  );

  app.get('/', (_req, res) => {
    res.send(getRootPayload());
  });

  return app;
}
