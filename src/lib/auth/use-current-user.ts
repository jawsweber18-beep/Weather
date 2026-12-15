import { useMemo } from "react";
import { authClient } from "./client";

export type AppUser = {
  id: string;
  displayName: string | null;
  primaryEmail: string | null;
};

export type CurrentUserState = {
  /** The user — `null` BOTH while the session loads and when signed out. */
  user: AppUser | null;
  /** True while the session is still resolving; don't treat `user: null` as signed out yet. */
  isPending: boolean;
};

/**
 * The signed-in user plus a loading flag. Guard routes by waiting out
 * `isPending` before redirecting on `user: null`, or a hard reload bounces
 * signed-in visitors to the login page.
 */
export function useCurrentUserState(): CurrentUserState {
  const { data, isPending } = authClient.useSession();
  const id = data?.user.id;
  const displayName = data?.user.name ?? null;
  const primaryEmail = data?.user.email ?? null;
  const user = useMemo<AppUser | null>(
    () => (id ? { id, displayName, primaryEmail } : null),
    [id, displayName, primaryEmail],
  );
  return useMemo(() => ({ user, isPending }), [user, isPending]);
}

/** Display-only: `null` means loading OR signed out. */
export function useCurrentUser(): AppUser | null {
  return useCurrentUserState().user;
}
