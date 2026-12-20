import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { authUserSchema, successSchema, type AuthUser, type LoginInput } from "@rcbmotors/shared";
import { UNAUTHORIZED_EVENT, apiGet, apiPost } from "../../lib/api";
import { AuthContext, AUTH_QUERY_KEY, type AuthContextValue } from "./auth-context";

/** /api/auth/me answers 200 + null when signed out (no console-error noise). */
const currentUserSchema = authUserSchema.nullable();

async function fetchCurrentUser(): Promise<AuthUser | null> {
  return apiGet("/auth/me", currentUserSchema);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true
  });

  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [queryClient]);

  const login = useCallback(
    async (input: LoginInput) => {
      const user = await apiPost("/auth/login", input, authUserSchema);
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
      return user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await apiPost("/auth/logout", undefined, successSchema);
    } finally {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth"
      });
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      isLoading: meQuery.isLoading,
      login,
      logout
    }),
    [meQuery.data, meQuery.isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
