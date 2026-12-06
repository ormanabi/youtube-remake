import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return Response.json({ error: "not_admin" }, { status: 403, headers: noStore });
  }
  const supabase = await createClient();
  if (!supabase) return Response.json({ error: "no_db" }, { status: 503, headers: noStore });
  const { data, error } = await supabase.rpc("admin_dashboard_data");
  if (error) return Response.json({ error: error.message }, { status: 400, headers: noStore });
  return Response.json(data, { headers: noStore });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "not_signed_in" }, { status: 401, headers: noStore });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.action !== "string") {
    return Response.json({ error: "bad_request" }, { status: 400, headers: noStore });
  }
  const supabase = await createClient();
  if (!supabase) return Response.json({ error: "no_db" }, { status: 503, headers: noStore });

  if (body.action === "delete_video") {
    const videoId = String(body.videoId ?? "");
    const { error } = await supabase.rpc("delete_video_any", { video_id: videoId });
    if (error) return Response.json({ error: error.message }, { status: 400, headers: noStore });
    return Response.json({ ok: true }, { headers: noStore });
  }

  if (!user.isAdmin) {
    return Response.json({ error: "not_admin" }, { status: 403, headers: noStore });
  }

  const { error } = await supabase.rpc("admin_manage_action", {
    action: body.action,
    handle: body.handle ?? null,
    video_id: body.videoId ?? null,
    word: body.word ?? null,
    on: Boolean(body.on),
  });
  if (error) return Response.json({ error: error.message }, { status: 400, headers: noStore });
  return Response.json({ ok: true }, { headers: noStore });
}
