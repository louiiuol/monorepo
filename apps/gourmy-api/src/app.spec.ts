import { describe, expect, it } from 'vitest';
import { createApp, getRootPayload } from './app';

describe('gourmy-api', () => {
  it('returns Hello API payload', () => {
    expect(getRootPayload()).toEqual({ message: 'Hello API' });
  });

  it('creates an express app instance', () => {
    const app = createApp();
    expect(typeof app.get).toBe('function');
  });
});
