import express from 'express';

export function getRootPayload() {
  return { message: 'Hello API' };
}

export function createApp() {
  const app = express();

  app.get('/', (_req, res) => {
    res.send(getRootPayload());
  });

  return app;
}
