import { createMiddleware } from "@tanstack/react-start";

/**
 * Server-function middleware that hands the handler the caller's verified user
 * id as `context.userId`, and rejects signed-out or cross-site callers:
 *
 *   export const listThings = createServerFn({ method: "GET" })
 *     .middleware([authMiddleware])
 *     .handler(async ({ context }) => query(context.userId));
 *
 * Scope every per-user query by `context.userId`; never trust an id sent by
 * the client.
 */
export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  // Only `.server` modules here, so they stay out of the browser bundle.
  const { assertSameSiteRequest } = await import("./isolation.server");
  const { requireUserId } = await import("./verify.server");
  assertSameSiteRequest();
  const userId = await requireUserId();
  return next({ context: { userId } });
});
