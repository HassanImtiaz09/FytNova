import { QueryClient } from "@tanstack/react-query";

/** What the server answered, kept in memory. One for the app, so that signing out can empty it. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
