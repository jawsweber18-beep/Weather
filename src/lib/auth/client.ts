import { createAuthClient } from "better-auth/react";

/** Browser client for this app's Better Auth at `/api/auth/*`. */
export const authClient = createAuthClient();

/**
 * Sign out, then go to `redirectTo`. Rejects if the server doesn't confirm:
 * the session cookie is HttpOnly, so only the server can end it.
 */
export async function signOut(redirectTo = "/login"): Promise<void> {
  const { error } = await authClient.signOut();
  if (error) throw new Error(error.message ?? "Sign-out failed");
  window.location.href = redirectTo;
}
