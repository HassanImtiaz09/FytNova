/** Signing in with the browser: leaving for the sign-in page, and coming back. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { startOAuthLogin } from "@/constants/oauth";
import * as Api from "@/lib/_core/api";
import * as Auth from "@/lib/_core/auth";

const STARTED_KEY = "@account/sign-in-started";
const MINUTES_ALLOWED = 20;

/** Opens the sign-in page. Throws when it cannot be opened. */
export async function startSignIn(): Promise<void> {
  await AsyncStorage.setItem(STARTED_KEY, String(Date.now()));
  await startOAuthLogin();
}

/** True once for each sign-in this phone started a short while ago. */
async function wasStartedHere(): Promise<boolean> {
  const started = Number(await AsyncStorage.getItem(STARTED_KEY));
  await AsyncStorage.removeItem(STARTED_KEY);
  const minutes = (Date.now() - started) / 60_000;
  return started > 0 && minutes >= 0 && minutes <= MINUTES_ALLOWED;
}

/**
 * Finishes a sign-in with what the sign-in page sent back. Throws when it did
 * not work, or when this phone never asked: a link from someone else must not
 * be able to put their account on this phone.
 */
export async function finishSignIn({ code, state }: { code: string; state: string }): Promise<void> {
  if (!(await wasStartedHere())) throw new Error("This phone did not start a sign-in");
  const { sessionToken, user } = await Api.exchangeOAuthCode(code, state);
  if (!sessionToken || !user) throw new Error("The server did not complete the sign-in");
  await Auth.setSessionToken(sessionToken);
  await Auth.setUserInfo({
    id: user.id,
    openId: user.openId,
    name: user.name,
    email: user.email,
    loginMethod: user.loginMethod,
    lastSignedIn: new Date(user.lastSignedIn || Date.now()),
  });
}
