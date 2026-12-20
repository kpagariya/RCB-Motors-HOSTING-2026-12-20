import { useQuery } from "@tanstack/react-query";
import { showroomListSchema } from "@rcbmotors/shared";
import { apiGet } from "../../lib/api";

export const showroomsQueryKey = ["showrooms"] as const;

export function useShowrooms() {
  return useQuery({
    queryKey: showroomsQueryKey,
    queryFn: ({ signal }) => apiGet("/showrooms", showroomListSchema, signal),
    staleTime: 5 * 60_000
  });
}
