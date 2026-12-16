import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as authApi from "@/api/auth";
import { setUnauthorizedHandler } from "@/api/client";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // true until the first session check finishes

  // Restore the session on page load. The httpOnly cookie is invisible to JS,
  // so asking the server who we are is the only way to know if we're logged in.
  useEffect(() => {
    let cancelled = false;
    authApi
      .getMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => !cancelled && setUser(null)) // 401 = no session, which is normal
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // A 401 on any later request means the session expired or was revoked
  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.clear();
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      const me = await authApi.login(credentials);
      queryClient.clear(); // never show a previous user's cached data
      setUser(me);
      return me;
    },
    [queryClient]
  );

  const register = useCallback(
    async (payload) => {
      const me = await authApi.register(payload); // registering also logs the user in
      queryClient.clear();
      setUser(me);
      return me;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Even if the request fails, drop the local session state
    } finally {
      queryClient.clear();
      setUser(null);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, isLoading, isAuthenticated: user !== null, login, register, logout }),
    [user, isLoading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}