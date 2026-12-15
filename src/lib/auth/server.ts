/**
 * Better Auth for this app (server-only): email/password accounts stored in
 * the app's own database. Sign-up is disabled; `npm run users` creates
 * accounts. Never import this from client code.
 *
 * Settings (process env):
 *   BETTER_AUTH_URL     the public address the app is opened at
 *   BETTER_AUTH_SECRET  signs sessions; without it a random one is used and
 *                       everyone is signed out on each restart
 *   DATABASE_URL        Postgres; unset uses the embedded PGLite database
 */
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getCookie } from "@tanstack/react-start/server";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import { ensureDbReady, getPglite } from "../db";
import { pgliteDialect } from "./pglite-dialect";

void ensureDbReady();

const env = (key: string): string | undefined => process.env[key]?.trim() || undefined;

// The dev server (port 8080) may be opened under any loopback name.
const LOCAL_DEV_ORIGINS = ["http://localhost:8080", "http://127.0.0.1:8080", "http://[::1]:8080"];

const explicitBaseURL = env("BETTER_AUTH_URL");
const baseURL = explicitBaseURL ?? {
  allowedHosts: ["localhost", "127.0.0.1", "[::1]"],
  protocol: "auto" as const,
  fallback: "http://localhost:8080",
};

// A dev-only fallback that survives module reloads, so HMR doesn't sign you out.
const globalRef = globalThis as typeof globalThis & { __authFallbackSecret__?: string };
function fallbackSecret(): string {
  if (!globalRef.__authFallbackSecret__) {
    console.warn("[auth] BETTER_AUTH_SECRET is not set: sessions end whenever the server restarts.");
    globalRef.__authFallbackSecret__ = randomBytes(32).toString("hex");
  }
  return globalRef.__authFallbackSecret__;
}

const databaseUrl = env("DATABASE_URL");
const database = databaseUrl
  ? new Pool({ connectionString: databaseUrl })
  : { dialect: pgliteDialect(() => getPglite()), type: "postgres" as const };

export const SESSION_TOKEN_COOKIE = "__Host-weather.session_token";

export const auth = betterAuth({
  baseURL,
  secret: env("BETTER_AUTH_SECRET") ?? fallbackSecret(),
  database,
  // Origins allowed to POST to /api/auth (sign-in, sign-out).
  trustedOrigins: explicitBaseURL ? [explicitBaseURL, ...LOCAL_DEV_ORIGINS] : LOCAL_DEV_ORIGINS,
  emailAndPassword: { enabled: true, disableSignUp: true },
  // Cache the session in a short-lived signed cookie so most reads skip the DB.
  session: { cookieCache: { enabled: true, maxAge: 300 } },
  // `__Host-` cookies: Secure, Path=/, and no Domain, so no other site on a
  // parent domain can set or overwrite them. Browsers allow Secure cookies on
  // http://localhost, so local dev still works.
  advanced: {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: true, sameSite: "lax", path: "/" },
    cookies: {
      session_token: { name: SESSION_TOKEN_COOKIE },
      session_data: { name: "__Host-weather.session_data" },
      dont_remember: { name: "__Host-weather.dont_remember" },
    },
  },
  // Bridges Better Auth's Set-Cookie into TanStack Start responses; keep last.
  plugins: [tanstackStartCookies()],
});

export function readSessionToken(): string | null {
  return getCookie(SESSION_TOKEN_COOKIE) ?? null;
}
