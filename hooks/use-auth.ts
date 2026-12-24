import * as Api from "@/lib/_core/api";
import * as Auth from "@/lib/_core/auth";
import { queryClient } from "@/lib/query-client";
import { useEffect, useSyncExternalStore } from "react";
import { Platform } from "react-native";

type UseAuthOptions = {
  autoFetch?: boolean;
};

interface AuthState {
  user: Auth.User | null;
  /** True until the saved sign-in has been read. */
  loading: boolean;
  error: Error | null;
}

// One state for the whole app, so signing out on one screen is seen by all.
let state: AuthState = { user: null, loading: true, error: null };
let firstLoad: Promise<void> | null = null;
const listeners = new Set<() => void>();

function update(patch: Partial<AuthState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

const getState = () => state;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

Auth.onUserChange((user) => {
  // The next person must not see what the last one's account answered.
  if (state.user && state.user.id !== user?.id) queryClient.clear();
  update({ user, loading: false, error: null });
});

async function refresh(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      // The browser signs in with a cookie, so only the server knows who it is.
      const apiUser = await Api.getMe();
      if (apiUser) {
        await Auth.setUserInfo({
          id: apiUser.id,
          openId: apiUser.openId,
          name: apiUser.name,
          email: apiUser.email,
          loginMethod: apiUser.loginMethod,
          lastSignedIn: new Date(apiUser.lastSignedIn),
        });
      } else {
        await Auth.clearUserInfo();
      }
      update({ loading: false, error: null });
      return;
    }
    // The saved details only count while there is a session to go with them.
    const token = await Auth.getSessionToken();
    update({ user: token ? await Auth.getUserInfo() : null, loading: false, error: null });
  } catch (err) {
    const error = err instanceof Error ? err : new Error("Failed to fetch user");
    console.error("[Auth] Could not read the sign-in:", error.message);
    update({ user: null, loading: false, error });
  }
}

async function logout(): Promise<void> {
  try {
    await Api.logout();
  } catch (err) {
    // Sign out on this device even if the server cannot be reached.
    console.error("[Auth] Logout request failed:", err instanceof Error ? err.message : err);
  } finally {
    await Auth.removeSessionToken();
    await Auth.clearUserInfo();
    update({ user: null, error: null });
  }
}

export function useAuth(options?: UseAuthOptions) {
  const { autoFetch = true } = options ?? {};
  const { user, loading, error } = useSyncExternalStore(subscribe, getState, getState);

  useEffect(() => {
    if (autoFetch) firstLoad ??= refresh();
  }, [autoFetch]);

  return { user, loading: autoFetch && loading, error, isAuthenticated: user !== null, refresh, logout };
}
