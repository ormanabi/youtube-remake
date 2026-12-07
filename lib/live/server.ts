import "server-only";
import { connection } from "next/server";
import { readSupabaseConfig } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { LiveChatMessage, LiveStreamCard, LiveStreamStatus, StreamMode } from "./types";

type StreamJoinRow = {
  video_id: string;
  status: string;
  stream_mode: string;
  started_at: string;
  videos: {
    id: string;
    title: string;
    visibility: string;
    thumbnail_url: string | null;
    views: number | string | null;
    channels: {
      id: string;
      handle: string;
      name: string;
      avatar_url: string | null;
      verified?: boolean;
    } | null;
  } | null;
};

/** Checks whether a watched video has a live stream (active or ended) and loads its recent chat. */
export async function liveInfoForWatch(videoId: string): Promise<{
  isLive: boolean;
  ended: boolean;
  streamMode: StreamMode;
  messages: LiveChatMessage[];
} | null> {
  await connection();
  if (!readSupabaseConfig()) return null;
  const supabase = await createClient();
  if (!supabase) return null;

  const { data: stream, error } = await supabase
    .from("live_streams")
    .select("video_id, status, stream_mode")
    .eq("video_id", videoId)
    .maybeSingle();

  if (error || !stream) return null;
  const row = stream as { video_id: string; status: string; stream_mode: string };

  const { data: chatRows } = await supabase
    .from("live_chat_messages")
    .select("id, video_id, author_name, author_avatar_url, author_handle, body, created_at")
    .eq("video_id", videoId)
    .order("created_at", { ascending: true })
    .limit(100);

  const messages: LiveChatMessage[] = ((chatRows ?? []) as Record<string, unknown>[]).map((m) => ({
    id: String(m.id),
    videoId: String(m.video_id),
    authorName: String(m.author_name ?? "Viewer"),
    authorAvatarUrl: (m.author_avatar_url as string | null) ?? null,
    authorHandle: (m.author_handle as string | null) ?? null,
    body: String(m.body ?? ""),
    createdAt: String(m.created_at),
  }));

  return {
    isLive: row.status === "live",
    ended: row.status === "ended",
    streamMode: row.stream_mode === "hls" ? "hls" : "webrtc",
    messages,
  };
}

/** Lists active and recent live streams across the platform or for a single channel. */
export async function listLiveStreams(channelId?: string): Promise<{
  liveNow: LiveStreamCard[];
  recent: LiveStreamCard[];
  preview: boolean;
  notSetUp: boolean;
  now: number;
}> {
  await connection();
  const now = Date.now();
  if (!readSupabaseConfig()) {
    return {
      liveNow: [],
      recent: [],
      preview: true,
      notSetUp: false,
      now,
    };
  }
  const supabase = await createClient();
  if (!supabase) return { liveNow: [], recent: [], preview: false, notSetUp: false, now };

  let query = supabase
    .from("live_streams")
    .select(
      "video_id, status, stream_mode, started_at, videos!inner(id, title, visibility, thumbnail_url, views, channels!inner(id, handle, name, avatar_url, verified))",
    )
    .order("started_at", { ascending: false })
    .limit(48);

  if (channelId) {
    query = query.eq("channel_id", channelId);
  }

  const { data, error } = await query;
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { liveNow: [], recent: [], preview: false, notSetUp: true, now };
    }
    return { liveNow: [], recent: [], preview: false, notSetUp: false, now };
  }

  const liveNow: LiveStreamCard[] = [];
  const recent: LiveStreamCard[] = [];

  for (const raw of (data ?? []) as unknown as StreamJoinRow[]) {
    const v = raw.videos;
    const ch = v?.channels;
    if (!v || !ch || v.visibility !== "public") continue;
    const card: LiveStreamCard = {
      videoId: v.id,
      title: v.title,
      thumbnail: v.thumbnail_url || "/sample-thumbnail.svg",
      status: (raw.status === "live" ? "live" : "ended") as LiveStreamStatus,
      streamMode: raw.stream_mode === "hls" ? "hls" : "webrtc",
      startedAt: raw.started_at,
      views: Number(v.views ?? 0),
      channel: {
        id: ch.id,
        handle: ch.handle,
        name: ch.name,
        avatarUrl: ch.avatar_url,
        verified: Boolean(ch.verified),
      },
    };
    if (card.status === "live") liveNow.push(card);
    else recent.push(card);
  }

  return { liveNow, recent, preview: false, notSetUp: false, now };
}
