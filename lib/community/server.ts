import "server-only";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { Channel } from "@/lib/channels/types";
import { readSupabaseConfig } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { CommunityPost, PollOption } from "./types";

type PostRow = {
  id: string;
  channel_id: string;
  owner_id: string;
  body: string;
  image_url: string | null;
  poll_options: unknown;
  like_count: number | null;
  created_at: string;
};

function parseOptions(raw: unknown, counts: Map<number, number>): { options: PollOption[]; total: number } {
  if (!Array.isArray(raw)) return { options: [], total: 0 };
  const options: PollOption[] = [];
  let total = 0;
  raw.forEach((item, index) => {
    const text = typeof item === "string" ? item : typeof (item as { text?: unknown })?.text === "string" ? String((item as { text: string }).text) : "";
    if (!text) return;
    const votes = counts.get(index) ?? 0;
    total += votes;
    options.push({ index, text, votes });
  });
  return { options, total };
}

/** Preview posts shown in `next dev` when Supabase is not connected. */
export function previewCommunityPosts(channel: Channel): CommunityPost[] {
  return [
    {
      id: "00000000-0000-4000-8000-00000000c001",
      channelId: channel.id,
      channelHandle: channel.handle,
      channelName: channel.name,
      channelAvatarUrl: channel.avatarUrl,
      channelVerified: Boolean(channel.verified),
      body: "Topluluk sekmemize hoş geldiniz! Önümüzdeki hafta hangi içerikleri görmek istersiniz?",
      imageUrl: null,
      pollOptions: [
        { index: 0, text: "Detaylı inceleme videosu", votes: 42 },
        { index: 1, text: "Canlı soru-cevap yayını", votes: 29 },
        { index: 2, text: "Kısa ipuçları (Shorts)", votes: 15 },
      ],
      totalVotes: 86,
      myVote: null,
      likeCount: 64,
      likedByMe: false,
      isOwner: false,
      createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
    },
  ];
}

/** Reads the latest community posts for one channel, including poll votes and likes. */
export async function channelCommunityPosts(channel: Channel): Promise<{
  posts: CommunityPost[];
  preview: boolean;
  notSetUp: boolean;
  now: number;
}> {
  await connection();
  const now = Date.now();
  if (!readSupabaseConfig()) {
    return { posts: previewCommunityPosts(channel), preview: true, notSetUp: false, now };
  }
  const supabase = await createClient();
  if (!supabase) return { posts: [], preview: false, notSetUp: false, now };

  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from("community_posts")
    .select("id, channel_id, owner_id, body, image_url, poll_options, like_count, created_at")
    .eq("channel_id", channel.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { posts: [], preview: false, notSetUp: true, now };
    }
    return { posts: [], preview: false, notSetUp: false, now };
  }

  const rows = (data ?? []) as PostRow[];
  if (rows.length === 0) return { posts: [], preview: false, notSetUp: false, now };

  const ids = rows.map((r) => r.id);
  const [likesRes, votesRes] = await Promise.all([
    user
      ? supabase.from("community_post_likes").select("post_id").eq("user_id", user.id).in("post_id", ids)
      : Promise.resolve({ data: [] as { post_id: string }[] }),
    supabase.from("community_poll_votes").select("post_id, user_id, option_index").in("post_id", ids),
  ]);

  const likedSet = new Set((likesRes.data ?? []).map((l) => String((l as { post_id: string }).post_id)));
  const votesByPost = new Map<string, Map<number, number>>();
  const myVoteByPost = new Map<string, number>();

  for (const v of (votesRes.data ?? []) as { post_id: string; user_id: string; option_index: number }[]) {
    let map = votesByPost.get(v.post_id);
    if (!map) {
      map = new Map();
      votesByPost.set(v.post_id, map);
    }
    map.set(v.option_index, (map.get(v.option_index) ?? 0) + 1);
    if (user && v.user_id === user.id) myVoteByPost.set(v.post_id, v.option_index);
  }

  const posts: CommunityPost[] = rows.map((r) => {
    const { options, total } = parseOptions(r.poll_options, votesByPost.get(r.id) ?? new Map());
    return {
      id: r.id,
      channelId: r.channel_id,
      channelHandle: channel.handle,
      channelName: channel.name,
      channelAvatarUrl: channel.avatarUrl,
      channelVerified: Boolean(channel.verified),
      body: r.body,
      imageUrl: r.image_url,
      pollOptions: options,
      totalVotes: total,
      myVote: myVoteByPost.get(r.id) ?? null,
      likeCount: Number(r.like_count ?? 0),
      likedByMe: likedSet.has(r.id),
      isOwner: Boolean(user && user.id === r.owner_id),
      createdAt: r.created_at,
    };
  });

  return { posts, preview: false, notSetUp: false, now };
}
