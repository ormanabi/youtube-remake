"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/lib/store/session";

/**
 * Supabase client for the browser.
 * Connects dynamically to `window.location.origin` whenever served by our
 * built-in online gateway (local, Cloudflare Tunnel, or Render 24/7 cloud),
 * including before SessionProvider finishes its async hydration fetch.
 */
export function createClient(): SupabaseClient | null {
  const config = useSession.getState().config;
  if (!config) {
    if (typeof window !== "undefined") {
      return createBrowserClient(window.location.origin, "sb_publishable_youtube_online_builtin", {
        cookieOptions: { name: "sb-127-auth-token" },
      });
    }
    return null;
  }
  if (typeof window !== "undefined" && /^http:\/\/127\.0\.0\.1:\d+$/i.test(config.url)) {
    return createBrowserClient(window.location.origin, config.key, {
      cookieOptions: { name: "sb-127-auth-token" },
    });
  }
  return createBrowserClient(config.url, config.key);
}
