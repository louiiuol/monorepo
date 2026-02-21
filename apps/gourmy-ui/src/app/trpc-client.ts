import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import type { AppRouter } from '@shared/trpc';

function getTrpcUrl(): string {
  if (typeof window === 'undefined') {
    return 'http://localhost:3000/trpc';
  }

  return '/trpc';
}

export const trpcClient = createTRPCProxyClient<AppRouter>({
  links: [
    httpBatchLink({
      url: getTrpcUrl(),
    }),
  ],
});
