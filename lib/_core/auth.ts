import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getApiBaseUrl, SESSION_TOKEN_KEY, USER_INFO_KEY } from "@/constants/oauth";

const SESSION_BACKEND_KEY = "app_session_backend";
let sessionBackendCheck: Promise<void> | null = null;

function ensureNativeSessionBackend(): Promise<void> {
  // API addresses are embedded in each native build. Bind stored credentials
  // to that address, and retire legacy sessions once when upgrading to Railway.
  // Share the check so concurrent auth hooks cannot clear a newly saved login.
  if (!sessionBackendCheck) {
    sessionBackendCheck = (async () => {
      const backend = getApiBaseUrl();
      if (!backend) throw new Error("FytNova's server address is not configured.");
      const previous = await SecureStore.getItemAsync(SESSION_BACKEND_KEY);
      if (previous === backend) return;
      await Promise.all([
        SecureStore.deleteItemAsync(SESSION_TOKEN_KEY),
        SecureStore.deleteItemAsync(USER_INFO_KEY),
      ]);
      await SecureStore.setItemAsync(SESSION_BACKEND_KEY, backend);
    })().catch((error) => {
      sessionBackendCheck = null;
      throw error;
    });
  }
  return sessionBackendCheck;
}

export type User = {
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: Date;
};

type UserListener = (user: User | null) => void;
const userListeners = new Set<UserListener>();

/** Tells the app who is signed in, whichever screen changed it. */
export function onUserChange(listener: UserListener): () => void {
  userListeners.add(listener);
  return () => userListeners.delete(listener);
}

export async function getSessionToken(): Promise<string | null> {
  try {
    // Web platform uses cookie-based auth, no manual token management needed
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token retrieval");
      return null;
    }

    // Use SecureStore for native
    await ensureNativeSessionBackend();
    console.log("[Auth] Getting session token...");
    const token = await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
    console.log(
      "[Auth] Session token retrieved from SecureStore:",
      token ? "present" : "missing",
    );
    return token;
  } catch (error) {
    console.error("[Auth] Failed to get session token:", error);
    return null;
  }
}

export async function setSessionToken(token: string): Promise<void> {
  try {
    // Web platform uses cookie-based auth, no manual token management needed
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token storage");
      return;
    }

    // Use SecureStore for native
    await ensureNativeSessionBackend();
    console.log("[Auth] Setting session token...");
    await SecureStore.setItemAsync(SESSION_TOKEN_KEY, token);
    console.log("[Auth] Session token stored in SecureStore successfully");
  } catch (error) {
    console.error("[Auth] Failed to set session token:", error);
    throw error;
  }
}

export async function removeSessionToken(): Promise<void> {
  try {
    // Web platform uses cookie-based auth, logout is handled by server clearing cookie
    if (Platform.OS === "web") {
      console.log("[Auth] Web platform uses cookie-based auth, skipping token removal");
      return;
    }

    // Use SecureStore for native
    console.log("[Auth] Removing session token...");
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
    console.log("[Auth] Session token removed from SecureStore successfully");
  } catch (error) {
    console.error("[Auth] Failed to remove session token:", error);
  }
}

export async function getUserInfo(): Promise<User | null> {
  try {
    console.log("[Auth] Getting user info...");

    let info: string | null = null;
    if (Platform.OS === "web") {
      // Use localStorage for web
      info = window.localStorage.getItem(USER_INFO_KEY);
    } else {
      // Use SecureStore for native
      await ensureNativeSessionBackend();
      info = await SecureStore.getItemAsync(USER_INFO_KEY);
    }

    if (!info) {
      console.log("[Auth] No user info found");
      return null;
    }
    const user = JSON.parse(info);
    console.log("[Auth] User info retrieved");
    return user;
  } catch (error) {
    console.error("[Auth] Failed to get user info:", error);
    return null;
  }
}

export async function setUserInfo(user: User): Promise<void> {
  try {
    console.log("[Auth] Setting user info...");

    if (Platform.OS === "web") {
      // Use localStorage for web
      window.localStorage.setItem(USER_INFO_KEY, JSON.stringify(user));
      userListeners.forEach((listener) => listener(user));
      return;
    }

    // Use SecureStore for native
    await ensureNativeSessionBackend();
    await SecureStore.setItemAsync(USER_INFO_KEY, JSON.stringify(user));
    userListeners.forEach((listener) => listener(user));
  } catch (error) {
    console.error("[Auth] Failed to set user info:", error);
  }
}

export async function clearUserInfo(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      // Use localStorage for web
      window.localStorage.removeItem(USER_INFO_KEY);
      userListeners.forEach((listener) => listener(null));
      return;
    }

    // Use SecureStore for native
    await SecureStore.deleteItemAsync(USER_INFO_KEY);
    userListeners.forEach((listener) => listener(null));
  } catch (error) {
    console.error("[Auth] Failed to clear user info:", error);
  }
}
