import { Platform } from "react-native";
import { api } from "./api";

type GoogleModule = typeof import("@react-native-google-signin/google-signin");

function load(): GoogleModule | null {
  if (Platform.OS !== "android") return null;
  // Loaded on demand so other platforms never touch the native module.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("@react-native-google-signin/google-signin") as GoogleModule;
}

/**
 * Android's own account sheet, with no browser. Returns false if the user closed it.
 * Needs an Android OAuth client for this package and signing key in Google Cloud.
 */
export async function signInWithAccountSheet(): Promise<boolean> {
  const google = load()!;
  const { googleClientId } = await api.authStatus();
  if (!googleClientId) throw new Error("Google sign-in isn't set up on the server yet.");
  google.GoogleSignin.configure({ webClientId: googleClientId });
  await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const result = await google.GoogleSignin.signIn();
  if (result.type !== "success") return false;
  if (!result.data.idToken) throw new Error("Google did not return a sign-in token.");
  await api.signInWithGoogleIdToken(result.data.idToken);
  return true;
}

/** Forgets the chosen account, so the next sign-in asks again. */
export async function signOutOfGoogle(): Promise<void> {
  await load()
    ?.GoogleSignin.signOut()
    .catch(() => undefined);
}
