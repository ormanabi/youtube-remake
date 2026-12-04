import { getCurrentUser } from "@/lib/auth";
import { LIVE_CHAT_MAX, type LiveChatMessage } from "@/lib/live/types";
import { createClient } from "@/lib/supabase/server";
import { DESCRIPTION_MAX, TITLE_MAX, isUuid, type Visibility } from "@/lib/upload/rules";

const headers = { "Cache-Control": "no-store" };

function bad(status: number, error: string, message: string) {
  return Response.json({ error, message }, { status, headers });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const videoId = url.searchParams.get("videoId")?.toLowerCase() ?? "";
  if (!isUuid(videoId)) return bad(400, "bad_id", "Invalid video id.");

  const supabase = await createClient();
  if (!supabase) return bad(503, "no_db", "Database is not connected.");

  const [{ data: stream }, { data: rows }] = await Promise.all([
    supabase.from("live_streams").select("status").eq("video_id", videoId).maybeSingle(),
    supabase
      .from("live_chat_messages")
      .select("id, video_id, author_name, author_avatar_url, author_handle, body, created_at")
      .eq("video_id", videoId)
      .order("created_at", { ascending: true })
      .limit(100),
  ]);

  const messages: LiveChatMessage[] = ((rows ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    videoId: String(m.video_id),
    authorName: String(m.author_name ?? "Viewer"),
    authorAvatarUrl: (m.author_avatar_url as string | null) ?? null,
    authorHandle: (m.author_handle as string | null) ?? null,
    body: String(m.body ?? ""),
    createdAt: String(m.created_at),
  }));

  return Response.json(
    { status: (stream as { status?: string } | null)?.status ?? "ended", messages },
    { status: 200, headers },
  );
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return bad(503, "no_db", "Database is not connected.");

  const user = await getCurrentUser();
  if (!user) return bad(401, "not_signed_in", "Sign in first.");

  const raw = await request.json().catch(() => null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad(400, "bad_request", "Invalid request.");
  const b = raw as Record<string, unknown>;
  const action = b.action;

  if (action === "start") {
    const title = typeof b.title === "string" ? b.title.trim() : "";
    const description = typeof b.description === "string" ? b.description : "";
    const visibility: Visibility =
      b.visibility === "unlisted" || b.visibility === "private" ? b.visibility : "public";
    const mode = b.mode === "hls" ? "hls" : "webrtc";
    const hlsUrl = typeof b.hlsUrl === "string" ? b.hlsUrl.trim() : "";
    const thumbnailUrl =
      typeof b.thumbnailUrl === "string" && b.thumbnailUrl.startsWith("https://") ? b.thumbnailUrl : null;

    if (!title || title.length > TITLE_MAX) return bad(400, "title_invalid", "Give your stream a title.");
    if (description.length > DESCRIPTION_MAX) return bad(400, "description_too_long", "Description is too long.");
    if (mode === "hls" && !/^https:\/\/.+\.m3u8(\?.*)?$/i.test(hlsUrl)) {
      return bad(400, "bad_hls_url", "Enter a valid https://...m3u8 stream URL.");
    }

    const { data, error } = await supabase.rpc("start_live_stream", {
      p_title: title,
      p_description: description,
      p_visibility: visibility,
      p_mode: mode,
      p_hls_url: mode === "hls" ? hlsUrl : null,
      p_thumbnail_url: thumbnailUrl,
    });
    if (error || !data) return bad(400, "start_failed", error?.message || "Could not start stream.");
    const videoId = String(data);
    return Response.json(
      { videoId, ownerId: user.id, watchUrl: `/watch?v=${videoId}` },
      { status: 200, headers },
    );
  }

  if (action === "end") {
    const videoId = typeof b.videoId === "string" ? b.videoId.toLowerCase() : "";
    if (!isUuid(videoId)) return bad(400, "bad_id", "Invalid stream id.");
    const replayPath = typeof b.replayPath === "string" ? b.replayPath : null;
    const durationS =
      typeof b.durationS === "number" && Number.isFinite(b.durationS) && b.durationS > 0 ? b.durationS : null;
    const thumbnailUrl =
      typeof b.thumbnailUrl === "string" && b.thumbnailUrl.startsWith("https://") ? b.thumbnailUrl : null;

    const { error } = await supabase.rpc("end_live_stream", {
      p_video_id: videoId,
      p_replay_path: replayPath,
      p_duration_s: durationS,
      p_thumbnail_url: thumbnailUrl,
    });
    if (error) return bad(400, "end_failed", error.message);
    return Response.json({ ok: true, watchUrl: `/watch?v=${videoId}` }, { status: 200, headers });
  }

  if (action === "chat") {
    const videoId = typeof b.videoId === "string" ? b.videoId.toLowerCase() : "";
    const text = typeof b.body === "string" ? b.body.trim() : "";
    if (!isUuid(videoId)) return bad(400, "bad_id", "Invalid stream id.");
    if (!text || text.length > LIVE_CHAT_MAX) {
      return bad(400, "bad_message", `Messages must be 1 to ${LIVE_CHAT_MAX} characters.`);
    }

    const { data: ch } = await supabase
      .from("channels")
      .select("handle, name, avatar_url")
      .eq("owner_id", user.id)
      .maybeSingle();
    const channelRow = ch as { handle?: string; name?: string; avatar_url?: string | null } | null;
    const authorName = channelRow?.name || user.displayName || user.username || "Viewer";
    const authorAvatarUrl = channelRow?.avatar_url || user.avatarUrl || null;
    const authorHandle = channelRow?.handle || user.username || null;

    const { data: inserted, error } = await supabase
      .from("live_chat_messages")
      .insert({
        video_id: videoId,
        user_id: user.id,
        author_name: authorName,
        author_avatar_url: authorAvatarUrl,
        author_handle: authorHandle,
        body: text,
      })
      .select("id, video_id, author_name, author_avatar_url, author_handle, body, created_at")
      .single();

    if (error || !inserted) return bad(400, "chat_failed", error?.message || "Could not send message.");
    const row = inserted as Record<string, unknown>;
    const message: LiveChatMessage = {
      id: String(row.id),
      videoId: String(row.video_id),
      authorName: String(row.author_name),
      authorAvatarUrl: (row.author_avatar_url as string | null) ?? null,
      authorHandle: (row.author_handle as string | null) ?? null,
      body: String(row.body),
      createdAt: String(row.created_at),
    };
    return Response.json({ message }, { status: 200, headers });
  }

  return bad(400, "bad_action", "Unknown action.");
}
