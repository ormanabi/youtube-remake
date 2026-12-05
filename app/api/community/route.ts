import { getCurrentUser } from "@/lib/auth";
import {
  POLL_OPTION_MAX,
  POLL_OPTIONS_LIMIT,
  POST_BODY_MAX,
} from "@/lib/community/types";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/upload/rules";

const headers = { "Cache-Control": "no-store" };

function bad(status: number, error: string, message: string) {
  return Response.json({ error, message }, { status, headers });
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

  if (action === "create") {
    const text = typeof b.body === "string" ? b.body.trim() : "";
    const imageUrl =
      typeof b.imageUrl === "string" && (b.imageUrl.startsWith("https://") || b.imageUrl.startsWith("http://"))
        ? b.imageUrl
        : null;
    const rawPoll = Array.isArray(b.pollOptions) ? b.pollOptions : [];
    const pollOptions = rawPoll
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);

    if (!text && !imageUrl && pollOptions.length === 0) {
      return bad(400, "empty_post", "Write something, attach an image, or add a poll.");
    }
    if (text.length > POST_BODY_MAX) {
      return bad(400, "too_long", `Posts can be up to ${POST_BODY_MAX} characters.`);
    }
    if (pollOptions.length === 1 || pollOptions.length > POLL_OPTIONS_LIMIT) {
      return bad(400, "bad_poll", `Polls need between 2 and ${POLL_OPTIONS_LIMIT} options.`);
    }
    if (pollOptions.some((o) => o.length > POLL_OPTION_MAX)) {
      return bad(400, "bad_poll", `Each poll option can be up to ${POLL_OPTION_MAX} characters.`);
    }

    const { data: channel } = await supabase
      .from("channels")
      .select("id, handle, name, avatar_url, verified")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (!channel) return bad(403, "no_channel", "Önce kanalınızı oluşturun.");
    const ch = channel as { id: string; handle: string; name: string; avatar_url: string | null; verified?: boolean };

    const { data: inserted, error } = await supabase
      .from("community_posts")
      .insert({
        channel_id: ch.id,
        owner_id: user.id,
        body: text,
        image_url: imageUrl,
        poll_options: pollOptions,
      })
      .select("id, created_at")
      .single();

    if (error || !inserted) return bad(500, "create_failed", error?.message || "Could not publish post.");
    const row = inserted as { id: string; created_at: string };

    return Response.json(
      {
        post: {
          id: row.id,
          channelId: ch.id,
          channelHandle: ch.handle,
          channelName: ch.name,
          channelAvatarUrl: ch.avatar_url,
          channelVerified: Boolean(ch.verified),
          body: text,
          imageUrl,
          pollOptions: pollOptions.map((opt, index) => ({ index, text: opt, votes: 0 })),
          totalVotes: 0,
          myVote: null,
          likeCount: 0,
          likedByMe: false,
          isOwner: true,
          createdAt: row.created_at,
        },
      },
      { status: 200, headers },
    );
  }

  if (action === "like") {
    const postId = typeof b.postId === "string" ? b.postId.toLowerCase() : "";
    if (!isUuid(postId)) return bad(400, "bad_id", "Invalid post id.");
    const { data, error } = await supabase.rpc("toggle_community_like", { p_post_id: postId });
    if (error) return bad(400, "like_failed", error.message);
    const out = (Array.isArray(data) ? data[0] : data) as { liked: boolean; like_count: number } | null;
    return Response.json({ liked: Boolean(out?.liked), likeCount: Number(out?.like_count ?? 0) }, { status: 200, headers });
  }

  if (action === "vote") {
    const postId = typeof b.postId === "string" ? b.postId.toLowerCase() : "";
    const optionIndex = typeof b.optionIndex === "number" ? b.optionIndex : NaN;
    if (!isUuid(postId) || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= POLL_OPTIONS_LIMIT) {
      return bad(400, "bad_vote", "Invalid poll vote.");
    }
    const { error } = await supabase
      .from("community_poll_votes")
      .upsert(
        { post_id: postId, user_id: user.id, option_index: optionIndex },
        { onConflict: "post_id,user_id" },
      );
    if (error) return bad(400, "vote_failed", error.message);

    const { data: allVotes } = await supabase
      .from("community_poll_votes")
      .select("option_index")
      .eq("post_id", postId);
    const counts: Record<number, number> = {};
    let total = 0;
    for (const v of (allVotes ?? []) as { option_index: number }[]) {
      counts[v.option_index] = (counts[v.option_index] ?? 0) + 1;
      total++;
    }
    return Response.json({ myVote: optionIndex, counts, totalVotes: total }, { status: 200, headers });
  }

  if (action === "delete") {
    const postId = typeof b.postId === "string" ? b.postId.toLowerCase() : "";
    if (!isUuid(postId)) return bad(400, "bad_id", "Invalid post id.");
    const { error } = await supabase.from("community_posts").delete().eq("id", postId);
    if (error) return bad(400, "delete_failed", error.message);
    return Response.json({ ok: true }, { status: 200, headers });
  }

  return bad(400, "bad_action", "Unknown action.");
}
