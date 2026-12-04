"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/lib/store/session";

/**
 * Supabase client for the browser.
 * The server passes the settings down at request time (see SessionProvider),
 * so the browser never depends on values frozen into the build.
 * Returns null when the database is not configured.
 */
export function createClient(): SupabaseClient | null {
  const config = useSession.getState().config;
  if (!config) return null;
  if (typeof window !== "undefined" && /^http:\/\/127\.0\.0\.1:\d+$/i.test(config.url)) {
    return createBrowserClient(window.location.origin, config.key, {
      cookieOptions: { name: "sb-127-auth-token" },
    });
  }
  return createBrowserClient(config.url, config.key);
}
