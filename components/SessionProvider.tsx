"use client";

import { useEffect } from "react";
import { useSession, type SessionUser } from "@/lib/store/session";
import type { SupabaseConfig } from "@/lib/supabase/env";

/**
 * Hands what the server read for this request (database settings, the signed
 * in person, evaluated feature flags) to the browser store, and keeps cloud
 * containers (e.g. Render free tier) warm while a tab is open.
 */
export function SessionProvider({
  config,
  user,
  flags,
}: {
  config: SupabaseConfig | null;
  user: SessionUser | null;
  flags: Record<string, boolean>;
}) {
  const setSession = useSession((s) => s.setSession);
  useEffect(() => {
    setSession({ config, user, flags });
  }, [config, user, flags, setSession]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetch("/api/health", { cache: "no-store" }).catch(() => {});
      }
    }, 240_000);
    return () => clearInterval(id);
  }, []);

  return null;
}
