import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      gcTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      // Keep refetchOnMount: true (default) so queries invalidated while unmounted
      // refresh when their page mounts, while fresh (staleTime: Infinity) queries never refetch.
      retry: false,
    },
  },
});
