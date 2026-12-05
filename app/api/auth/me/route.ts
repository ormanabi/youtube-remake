import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "no-store" };

/**
 * GET /api/auth/me
 * Returns the currently signed-in account, profile, channel, admin role, and
 * verified status so external OAuth / frontend consumers can inspect session state.
 */
export async function GET() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ authenticated: false, user: null, channel: null }, { status: 200, headers });
  }

  const supabase = await createClient();
  let role = "user";
  let channel: {
    id: string;
    handle: string;
    name: string;
    avatarUrl: string | null;
    bannerUrl: string | null;
    verified: boolean;
    subscriberCount: number;
  } | null = null;

  if (supabase) {
    const [{ data: prof }, { data: ch }] = await Promise.all([
      supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
      supabase
        .from("channels")
        .select("id, handle, name, avatar_url, banner_url, verified, subscriber_count")
        .eq("owner_id", user.id)
        .maybeSingle(),
    ]);
    if (prof && typeof (prof as { role?: string }).role === "string") {
      role = (prof as { role: string }).role;
    }
    if (ch) {
      const row = ch as {
        id: string;
        handle: string;
        name: string;
        avatar_url: string | null;
        banner_url: string | null;
        verified?: boolean;
        subscriber_count?: number;
      };
      channel = {
        id: row.id,
        handle: row.handle,
        name: row.name,
        avatarUrl: row.avatar_url,
        bannerUrl: row.banner_url,
        verified: Boolean(row.verified),
        subscriberCount: Number(row.subscriber_count ?? 0),
      };
    }
  }

  return Response.json(
    {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        onboarded: user.onboarded,
        role,
        isAdmin: role === "admin",
        verified: Boolean(channel?.verified),
      },
      channel,
    },
    { status: 200, headers },
  );
}
