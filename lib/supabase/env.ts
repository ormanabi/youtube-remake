export const SUPABASE_URL_ENV = "NEXT_PUBLIC_SUPABASE_URL";
export const SUPABASE_KEY_ENV = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";

export type SupabaseConfig = { url: string; key: string };

/**
 * Reads the Supabase settings on the server at request time.
 * Checks runtime-only INTERNAL_SUPABASE_URL / INTERNAL_SUPABASE_KEY first so
 * Turbopack never constant-folds build-time ports into server bundles (e.g.
 * when Render assigns PORT=10000 at runtime).
 */
export function readSupabaseConfig(): SupabaseConfig | null {
  const env = process.env;
  const internalUrlKey = ["INTERNAL", "SUPABASE", "URL"].join("_");
  const internalKeyKey = ["INTERNAL", "SUPABASE", "KEY"].join("_");
  const publicUrlKey = ["NEXT_PUBLIC", "SUPABASE", "URL"].join("_");
  const publicKeyKey = ["NEXT_PUBLIC", "SUPABASE", "PUBLISHABLE", "KEY"].join("_");
  const url = (env[internalUrlKey] ?? env[publicUrlKey])?.trim();
  const key = (env[internalKeyKey] ?? env[publicKeyKey])?.trim();
  if (!url || !key) return null;
  return { url, key };
}
