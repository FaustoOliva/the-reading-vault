/**
 * Reading Route Query Hook
 * React Query hook for the active yearly reading route.
 *
 * Rules:
 * - Use React Query for server state
 * - Reading mutations invalidate the route so derived progress refreshes
 * - Type the response explicitly
 */

import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import type { ReadingRoute } from "@/types/readingRoute";

export const readingRouteKeys = {
  all: ["readingRoute"] as const,
  active: () => [...readingRouteKeys.all, "active"] as const,
};

/**
 * Hook: Fetch the latest active reading route
 */
export function useActiveReadingRoute() {
  return useQuery({
    queryKey: readingRouteKeys.active(),
    queryFn: async () => {
      const response = await api.get<{
        success: boolean;
        data: ReadingRoute | null;
      }>("/api/reading-routes/active");

      return response.data;
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}
