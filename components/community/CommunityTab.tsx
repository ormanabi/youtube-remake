"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { CloseIcon, DeleteIcon, ImageIcon, PollIcon, ThumbUpIcon, VerifiedBadge } from "@/components/icons";
import type { Channel } from "@/lib/channels/types";
import {
  POLL_OPTION_MAX,
  POLL_OPTIONS_LIMIT,
  POST_BODY_MAX,
  type CommunityPost,
} from "@/lib/community/types";
import { useSession } from "@/lib/store/session";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/watch/format";

async function callCommunity<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/community", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(json.message || "Action failed.");
  return json;
}

function Composer({
  channel,
  preview,
  onCreated,
}: {
  channel: Channel;
  preview: boolean;
  onCreated: (post: CommunityPost) => void;
}) {
  const [body, setBody] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cleanOptions = pollOpen ? options.map((o) => o.trim()).filter(Boolean) : [];
  const canPost =
    !preview &&
    !busy &&
    !uploadingImg &&
    (body.trim().length > 0 || imageUrl !== null || cleanOptions.length >= 2) &&
    (!pollOpen || cleanOptions.length >= 2);

  async function pickImage(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("JPG, PNG veya WebP görseli seçin.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Görseller en fazla 4 MB olabilir.");
      return;
    }
    setUploadingImg(true);
    setError(null);
    try {
      const supabase = createClient();
      if (!supabase) throw new Error("Database is not connected.");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sign in first.");
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${auth.user.id}/community/${Date.now()}.${ext}`;
      const bucket = supabase.storage.from("thumbnails");
      const { error: upErr } = await bucket.upload(path, file, {
        contentType: file.type,
        upsert: true,
        cacheControl: "31536000",
      });
      if (upErr) throw new Error(upErr.message);
      setImageUrl(bucket.getPublicUrl(path).data.publicUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Görsel yüklenemedi.");
    } finally {
      setUploadingImg(false);
    }
  }

  async function submit() {
    if (!canPost) return;
    setBusy(true);
    setError(null);
    try {
      const out = await callCommunity<{ post: CommunityPost }>({
        action: "create",
        body,
        imageUrl,
        pollOptions: pollOpen ? cleanOptions : [],
      });
      onCreated(out.post);
      setBody("");
      setImageUrl(null);
      setPollOpen(false);
      setOptions(["", ""]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gönderi paylaşılamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-[2px] border border-divider bg-surface p-4 sm:p-5" data-community-composer>
      <div className="flex items-start gap-3">
        <Avatar name={channel.name} url={channel.avatarUrl} size={40} />
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1 text-[13px] font-medium text-text">
            <span>{channel.name}</span>
            {channel.verified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0 text-text-2" />}
          </p>
          <textarea
            value={body}
            maxLength={POST_BODY_MAX}
            rows={3}
            disabled={preview || busy}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Abone ve takipçilerinizle bir gelişme paylaşın..."
            className="mt-2 w-full resize-y border-b border-divider bg-transparent pb-2 text-[14px] leading-5 text-text outline-none focus:border-[var(--focus)] placeholder:text-text-3"
          />

          {imageUrl && (
            <div className="relative mt-3 inline-block max-w-full overflow-hidden rounded-[2px] border border-divider">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt="" className="max-h-[320px] w-auto object-contain" />
              <button
                type="button"
                onClick={() => setImageUrl(null)}
                aria-label="Remove image"
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          )}

          {pollOpen && (
            <div className="mt-3 space-y-2 rounded-[2px] border border-divider bg-page p-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase text-text-2">Anket seçenekleri</span>
                <button
                  type="button"
                  onClick={() => setPollOpen(false)}
                  className="text-[12px] font-medium uppercase text-text-2 hover:text-text"
                >
                  Anketi kaldır
                </button>
              </div>
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={opt}
                    maxLength={POLL_OPTION_MAX}
                    placeholder={`Seçenek ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...options];
                      next[idx] = e.target.value;
                      setOptions(next);
                    }}
                    className="h-9 flex-1 rounded-[2px] border border-[var(--input-border)] bg-surface px-3 text-[14px] text-text outline-none focus:border-[var(--focus)]"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      aria-label={`Remove option ${idx + 1}`}
                      onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                      className="grid h-8 w-8 place-items-center rounded-full text-icon hover:bg-hover"
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
              {options.length < POLL_OPTIONS_LIMIT && (
                <button
                  type="button"
                  onClick={() => setOptions([...options, ""])}
                  className="btn-text !h-8 !px-2 !text-[13px] !text-[var(--link)]"
                >
                  + Başka seçenek ekle
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-2 text-[13px] text-[var(--error)]">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={preview || uploadingImg || busy}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-9 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-medium uppercase text-text-2 hover:bg-hover"
              >
                <ImageIcon className="h-5 w-5" />
                {uploadingImg ? "Yükleniyor..." : "Görsel"}
              </button>
              <button
                type="button"
                disabled={preview || busy}
                onClick={() => setPollOpen((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-medium uppercase hover:bg-hover ${
                  pollOpen ? "text-[var(--link)]" : "text-text-2"
                }`}
              >
                <PollIcon className="h-5 w-5" />
                Anket
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void pickImage(f);
                }}
              />
            </div>

            <button type="button" disabled={!canPost} onClick={() => void submit()} className="btn-blue">
              {busy ? "Paylaşılıyor" : "Paylaş"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PostCard({
  post,
  now,
  preview,
  onDelete,
}: {
  post: CommunityPost;
  now: number;
  preview: boolean;
  onDelete: (id: string) => void;
}) {
  const router = useRouter();
  const signedIn = useSession((s) => (s.loaded ? s.user !== null : post.likedByMe || post.myVote !== null));
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [myVote, setMyVote] = useState<number | null>(post.myVote);
  const [options, setOptions] = useState(post.pollOptions);
  const [totalVotes, setTotalVotes] = useState(post.totalVotes);
  const [busy, setBusy] = useState(false);

  async function toggleLike() {
    if (preview || busy) return;
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(Math.max(0, prevCount + (prevLiked ? -1 : 1)));
    try {
      const out = await callCommunity<{ liked: boolean; likeCount: number }>({ action: "like", postId: post.id });
      setLiked(out.liked);
      setLikeCount(out.likeCount);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
    }
  }

  async function vote(optionIndex: number) {
    if (preview || !signedIn || busy) return;
    setBusy(true);
    try {
      const out = await callCommunity<{ myVote: number; counts: Record<number, number>; totalVotes: number }>({
        action: "vote",
        postId: post.id,
        optionIndex,
      });
      setMyVote(out.myVote);
      setTotalVotes(out.totalVotes);
      setOptions((prev) => prev.map((o) => ({ ...o, votes: out.counts[o.index] ?? 0 })));
    } catch {
      // Keep existing state on error.
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (preview || busy) return;
    setBusy(true);
    try {
      await callCommunity({ action: "delete", postId: post.id });
      onDelete(post.id);
    } catch {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[2px] border border-divider bg-surface p-4 sm:p-5" data-community-post={post.id}>
      <div className="flex items-start gap-3">
        <Link href={`/@${post.channelHandle}`} className="shrink-0">
          <Avatar name={post.channelName} url={post.channelAvatarUrl} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex min-w-0 items-center gap-1 truncate text-[13px] leading-[18px]">
              <Link href={`/@${post.channelHandle}`} className="truncate font-medium text-text hover:underline">
                {post.channelName}
              </Link>
              {post.channelVerified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0 text-text-2" />}
              <span className="ml-1 shrink-0 text-text-2">{timeAgo(post.createdAt, now)}</span>
            </div>
            {post.isOwner && !preview && (
              <button
                type="button"
                onClick={() => void remove()}
                aria-label="Gönderiyi sil"
                title="Gönderiyi sil"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-icon hover:bg-hover"
              >
                <DeleteIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          {post.body && (
            <p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-5 text-text">{post.body}</p>
          )}

          {post.imageUrl && (
            <div className="mt-3 overflow-hidden rounded-[2px] border border-divider bg-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={post.imageUrl} alt="" className="max-h-[520px] w-full object-contain" />
            </div>
          )}

          {options.length > 0 && (
            <div className="mt-3 space-y-2" role="group" aria-label="Poll">
              {options.map((opt) => {
                const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                const picked = myVote === opt.index;
                const showResults = myVote !== null || preview;
                return (
                  <button
                    key={opt.index}
                    type="button"
                    disabled={preview || !signedIn || busy}
                    onClick={() => void vote(opt.index)}
                    className={`relative flex min-h-10 w-full items-center justify-between overflow-hidden rounded-[2px] border px-3 py-2 text-left text-[14px] transition-colors ${
                      picked
                        ? "border-[var(--link)] text-text"
                        : "border-divider text-text hover:bg-hover"
                    } disabled:cursor-default`}
                  >
                    {showResults && (
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 bg-[color-mix(in_srgb,var(--link)_14%,transparent)] transition-[width] duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <span className="relative font-normal">{opt.text}</span>
                    {showResults && (
                      <span className="relative ml-3 shrink-0 text-[13px] font-medium text-text-2">{pct}%</span>
                    )}
                  </button>
                );
              })}
              <p className="text-[12px] text-text-2">
                {`${totalVotes.toLocaleString("tr-TR")} oy`}
                {!signedIn && !preview ? " · Oy vermek için giriş yapın" : ""}
              </p>
            </div>
          )}

          <div className="mt-3 flex items-center gap-4">
            <button
              type="button"
              onClick={() => void toggleLike()}
              disabled={preview}
              aria-pressed={liked}
              aria-label={liked ? "Gönderiyi beğenmekten vazgeç" : "Gönderiyi beğen"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[13px] hover:bg-hover disabled:opacity-70 ${
                liked ? "font-medium text-[var(--link)]" : "text-text-2"
              }`}
            >
              <ThumbUpIcon className="h-4 w-4" />
              <span>{likeCount > 0 ? likeCount.toLocaleString("tr-TR") : ""}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CommunityTabClient({
  channel,
  initialPosts,
  isOwner,
  preview,
  notSetUp,
  now,
}: {
  channel: Channel;
  initialPosts: CommunityPost[];
  isOwner?: boolean;
  preview: boolean;
  notSetUp: boolean;
  now: number;
}) {
  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);

  if (notSetUp) {
    return (
      <div className="mx-auto max-w-[852px] px-4 py-12 text-center sm:px-6">
        <p className="text-[16px] text-text">Community posts aren&apos;t set up yet.</p>
        <p className="mt-1 text-[14px] text-text-2">Run supabase/ALL_IN_ONE_SETUP.sql in the Supabase SQL editor.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[852px] px-4 py-6 sm:px-6" data-community-tab>
      {isOwner && (
        <Composer
          channel={channel}
          preview={preview}
          onCreated={(p) => setPosts((prev) => [p, ...prev])}
        />
      )}

      {posts.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <PollIcon className="h-16 w-16 text-text-3" />
          <p className="mt-4 text-[16px] leading-[22px] text-text">Bu kanal henüz gönderi paylaşmadı</p>
          {isOwner && (
            <p className="mt-1 text-[14px] text-text-2">Yukarıdan abonelerinizle duyuru, anket ve görsel paylaşabilirsiniz.</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              now={now}
              preview={preview}
              onDelete={(id) => setPosts((prev) => prev.filter((item) => item.id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
