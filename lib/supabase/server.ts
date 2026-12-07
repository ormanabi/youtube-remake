import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readSupabaseConfig } from "./env";

/**
 * Supabase client for Server Components, Server Functions and Route Handlers.
 * Returns null when the database is not configured, so callers can show
 * a friendly state instead of crashing. `headers` go on every request it
 * makes (search sends the visitor's address for its rate limit).
 */
export async function createClient(opts: { headers?: Record<string, string> } = {}) {
  const config = readSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  const isLoopback = /^http:\/\/127\.0\.0\.1:\d+$/i.test(config.url);

  return createServerClient(config.url, config.key, {
    ...(opts.headers ? { global: { headers: opts.headers } } : {}),
    ...(isLoopback ? { cookieOptions: { name: "sb-127-auth-token" } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read only.
        }
      },
    },
  });
}
