import { MutationCache, QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // Only log if the mutation does not provide its own onError handler
      if (!mutation.options.onError && import.meta.env.DEV) {
        console.warn('[Mutation Error]', error?.response?.data?.message || error?.message || error);
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
