"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { LIVE_CHAT_MAX, type LiveChatMessage } from "@/lib/live/types";
import { useSession } from "@/lib/store/session";
import { createClient } from "@/lib/supabase/client";

/**
 * 2019 YouTube Live Chat box: sits at the top of the right column on /watch
 * (and inside /studio/live). Syncs instantly over a Supabase Realtime
 * broadcast channel and also persists every message in Postgres.
 */
export function LiveChat({
  videoId,
  initialMessages = [],
  isLive,
}: {
  videoId: string;
  initialMessages?: LiveChatMessage[];
  isLive: boolean;
}) {
  const user = useSession((s) => s.user);
  const [messages, setMessages] = useState<LiveChatMessage[]>(initialMessages);
  const [live, setLive] = useState(isLive);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const chanRef = useRef<ReturnType<NonNullable<ReturnType<typeof createClient>>["channel"]> | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, collapsed]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase.channel(`live-chat:${videoId}`, {
      config: { broadcast: { self: false } },
    });
    chanRef.current = channel;

    channel
      .on("broadcast", { event: "chat" }, ({ payload }) => {
        const msg = payload as LiveChatMessage;
        if (!msg?.id) return;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-199), msg]));
      })
      .on("broadcast", { event: "ended" }, () => {
        setLive(false);
      })
      .subscribe();

    // Gentle fallback poll every 6s so viewers behind strict proxies never miss messages.
    const poll = setInterval(() => {
      fetch(`/api/live?videoId=${encodeURIComponent(videoId)}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { status?: string; messages?: LiveChatMessage[] } | null) => {
          if (!data) return;
          if (data.status === "ended") setLive(false);
          if (Array.isArray(data.messages)) {
            setMessages((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              const extra = data.messages!.filter((m) => !seen.has(m.id));
              return extra.length ? [...prev, ...extra].slice(-200) : prev;
            });
          }
        })
        .catch(() => {});
    }, 6000);

    return () => {
      clearInterval(poll);
      chanRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [videoId]);

  async function send() {
    const clean = text.trim();
    if (!clean || !user || sending || !live) return;
    setSending(true);
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "chat", videoId, body: clean }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: LiveChatMessage };
      if (res.ok && json.message) {
        const msg = json.message;
        setText("");
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev.slice(-199), msg]));
        void chanRef.current?.send({ type: "broadcast", event: "chat", payload: msg });
      }
    } finally {
      setSending(false);
    }
  }

  if (collapsed) {
    return (
      <div className="mb-4 rounded-[2px] border border-divider bg-surface">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="flex h-10 w-full items-center justify-center text-[13px] font-medium uppercase text-text hover:bg-hover"
        >
          Sohbeti göster
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Canlı sohbet"
      data-live-chat={live ? "live" : "replay"}
      className="mb-4 flex h-[480px] flex-col overflow-hidden rounded-[2px] border border-divider bg-surface"
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-divider px-4">
        <div className="flex items-center gap-2">
          <span className="text-[15px] font-normal text-text">{live ? "Öne çıkan sohbet" : "Canlı sohbet tekrarı"}</span>
          {live && (
            <span className="inline-flex items-center gap-1 rounded-[2px] bg-red px-1.5 py-0.5 text-[11px] font-medium uppercase text-white">
              Canlı
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="text-[12px] font-medium uppercase text-text-2 hover:text-text"
        >
          Gizle
        </button>
      </header>

      <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-text-2">
            {live ? "Canlı sohbete hoş geldiniz! Aşağıdan merhaba deyin." : "Bu yayında sohbet mesajı gönderilmedi."}
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="flex items-start gap-2.5 text-[13px] leading-[18px]">
              <Avatar name={m.authorName} url={m.authorAvatarUrl} size={24} />
              <p className="min-w-0 break-words">
                <span className="mr-2 font-medium text-text-2">{m.authorName}</span>
                <span className="text-text">{m.body}</span>
              </p>
            </div>
          ))
        )}
      </div>

      <footer className="shrink-0 border-t border-divider px-3 py-2.5">
        {!live ? (
          <p className="text-center text-[12px] text-text-2">Bu yayın için canlı sohbet sona erdi.</p>
        ) : !user ? (
          <div className="flex items-center justify-between gap-2 text-[13px] text-text-2">
            <span>Sohbete katılmak için giriş yapın</span>
            <Link href={`/login?next=${encodeURIComponent(`/watch?v=${videoId}`)}`} className="btn-blue !h-8 !px-3 !text-[12px]">
              Giriş yap
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-center gap-2"
          >
            <Avatar name={user.displayName || user.username || "Sen"} url={user.avatarUrl} size={24} />
            <input
              type="text"
              value={text}
              maxLength={LIVE_CHAT_MAX}
              placeholder="Bir şeyler yaz..."
              onChange={(e) => setText(e.target.value)}
              className="h-8 min-w-0 flex-1 border-b border-divider bg-transparent text-[13px] text-text outline-none transition-colors focus:border-text placeholder:text-text-3"
            />
            <button
              type="submit"
              disabled={!text.trim() || sending}
              className="text-[13px] font-medium uppercase text-[var(--link)] disabled:opacity-40"
            >
              Gönder
            </button>
          </form>
        )}
      </footer>
    </section>
  );
}
