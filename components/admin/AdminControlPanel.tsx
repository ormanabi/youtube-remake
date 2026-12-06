"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { DeleteIcon, VerifiedBadge } from "@/components/icons";
import { useSubscriptions } from "@/lib/store/subscriptions";

type AdminUser = {
  id: string;
  username: string;
  displayName: string;
  handle: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  isFounder: boolean;
  verified: boolean;
  banned: boolean;
  subscriberCount: number;
  videoCount: number;
};

type AdminVideo = {
  id: string;
  title: string;
  visibility: string;
  isShort: boolean;
  views: number;
  likes: number;
  comments: number;
  thumbnailUrl: string | null;
  channelHandle: string;
  channelName: string;
  channelVerified: boolean;
};

type AdminComment = {
  id: string;
  videoId: string;
  videoTitle: string;
  body: string;
  authorHandle: string;
  authorName: string;
};

type AdminData = {
  users: AdminUser[];
  videos: AdminVideo[];
  comments: AdminComment[];
  blockedWords: { word: string }[];
};

export function AdminControlPanel() {
  const [tab, setTab] = useState<"users" | "videos" | "comments" | "words">("users");
  const [data, setData] = useState<AdminData | null>(null);
  const [search, setSearch] = useState("");
  const [quickHandle, setQuickHandle] = useState("");
  const [newWord, setNewWord] = useState("");
  const [busy, setBusy] = useState(false);
  const showToast = useSubscriptions((s) => s.showToast);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/manage", { cache: "no-store" });
    if (res.ok) setData((await res.json()) as AdminData);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/manage", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setData(d as AdminData);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function act(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/manage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        showToast(j.error === "founder_protected" ? "Kurucu hesap (Gekdake) korunmaktadır." : "İşlem başarısız oldu.");
      } else {
        showToast(successMsg);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteCommentById(id: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/comments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        showToast("Yorum kaldırıldı");
        await load();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return <div className="mb-8 h-40 animate-pulse rounded-sm bg-skeleton" />;
  }

  const q = search.trim().toLowerCase();
  const filteredUsers = data.users.filter(
    (u) => !q || u.handle.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q),
  );
  const filteredVideos = data.videos.filter(
    (v) => !q || v.title.toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q),
  );

  return (
    <div className="mb-10 rounded-[4px] border border-divider bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-divider pb-4">
        <div>
          <h2 className="text-[20px] font-medium text-text">LahmacunTube Yönetim Merkezi</h2>
          <p className="mt-0.5 text-[13px] text-text-2">
            Kullanıcı banlama, yönetici (admin) ekleme, doğrulama rozeti, video/Shorts ve yorum silme işlemleri.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-3 text-center">
          <div className="rounded-sm bg-page px-3 py-2">
            <div className="text-[18px] font-bold text-text">{data.users.length}</div>
            <div className="text-[11px] uppercase text-text-2">Kullanıcı</div>
          </div>
          <div className="rounded-sm bg-page px-3 py-2">
            <div className="text-[18px] font-bold text-text">{data.videos.length}</div>
            <div className="text-[11px] uppercase text-text-2">Video</div>
          </div>
          <div className="rounded-sm bg-page px-3 py-2">
            <div className="text-[18px] font-bold text-text">{data.videos.filter((v) => v.isShort).length}</div>
            <div className="text-[11px] uppercase text-text-2">Shorts</div>
          </div>
          <div className="rounded-sm bg-page px-3 py-2">
            <div className="text-[18px] font-bold text-[var(--error)]">{data.users.filter((u) => u.banned).length}</div>
            <div className="text-[11px] uppercase text-text-2">Banlı</div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["users", `Kullanıcılar ve Yetkiler (${data.users.length})`],
              ["videos", `Videolar ve Shorts (${data.videos.length})`],
              ["comments", `Yorumlar (${data.comments.length})`],
              ["words", `Yasaklı Kelimeler (${data.blockedWords.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`h-9 rounded-sm px-3 text-[13px] font-medium transition-colors ${
                tab === k ? "bg-[var(--link)] text-white" : "bg-page text-text-2 hover:bg-hover hover:text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {(tab === "users" || tab === "videos") && (
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Kullanıcı veya video ara..."
            className="h-9 w-full max-w-[260px] rounded-sm border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[13px] text-text outline-none focus:border-[var(--focus)]"
          />
        )}
      </div>

      {tab === "users" && (
        <div className="mt-4">
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-sm bg-page p-3">
            <input
              value={quickHandle}
              onChange={(e) => setQuickHandle(e.target.value)}
              placeholder="@kullaniciadi girin"
              className="h-9 min-w-[200px] flex-1 rounded-sm border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[13px] text-text outline-none"
            />
            <button
              type="button"
              disabled={busy || !quickHandle.trim()}
              onClick={() => void act({ action: "set_role", handle: quickHandle, on: true }, "Yönetici yetkisi verildi")}
              className="btn-blue !h-9 !text-[12px]"
            >
              Yönetici Ekle
            </button>
            <button
              type="button"
              disabled={busy || !quickHandle.trim()}
              onClick={() => void act({ action: "set_verified", handle: quickHandle, on: true }, "Doğrulama rozeti verildi")}
              className="btn-text !h-9 border border-divider !text-[12px]"
            >
              Rozet Ver (✓)
            </button>
            <button
              type="button"
              disabled={busy || !quickHandle.trim()}
              onClick={() => void act({ action: "set_banned", handle: quickHandle, on: true }, "Kullanıcı yasaklandı (banlandı)")}
              className="h-9 rounded-sm bg-[var(--red)] px-3 text-[12px] font-medium uppercase text-white"
            >
              Banla
            </button>
          </div>

          <div className="divide-y divide-divider border border-divider">
            {filteredUsers.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={u.displayName} url={u.avatarUrl} size={36} />
                  <div>
                    <div className="flex items-center gap-1.5 text-[14px] font-medium text-text">
                      <Link href={`/@${u.handle}`} className="hover:underline">
                        {u.displayName}
                      </Link>
                      {u.verified && <VerifiedBadge />}
                      {u.isFounder && (
                        <span className="rounded-sm bg-[#ff0000] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          Kurucu
                        </span>
                      )}
                      {u.isAdmin && !u.isFounder && (
                        <span className="rounded-sm bg-[var(--link)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          Yönetici
                        </span>
                      )}
                      {u.banned && (
                        <span className="rounded-sm bg-black px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          Banlı
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-text-2">
                      @{u.handle} · {u.subscriberCount} abone · {u.videoCount} video
                    </div>
                  </div>
                </div>

                {!u.isFounder && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          { action: "set_role", handle: u.handle, on: !u.isAdmin },
                          u.isAdmin ? "Yöneticilik kaldırıldı" : "Yönetici yapıldı",
                        )
                      }
                      className="h-8 rounded-sm border border-divider px-2.5 text-[12px] font-medium text-text hover:bg-hover"
                    >
                      {u.isAdmin ? "Yöneticiliği Al" : "Yönetici Yap"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          { action: "set_verified", handle: u.handle, on: !u.verified },
                          u.verified ? "Rozet kaldırıldı" : "Doğrulama rozeti verildi",
                        )
                      }
                      className="h-8 rounded-sm border border-divider px-2.5 text-[12px] font-medium text-text hover:bg-hover"
                    >
                      {u.verified ? "Rozeti Kaldır" : "Rozet Ver ✓"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          { action: "set_banned", handle: u.handle, on: !u.banned },
                          u.banned ? "Ban kaldırıldı" : "Hesap banlandı",
                        )
                      }
                      className={`h-8 rounded-sm px-2.5 text-[12px] font-medium text-white ${
                        u.banned ? "bg-[#2ba640]" : "bg-[var(--red)]"
                      }`}
                    >
                      {u.banned ? "Banı Kaldır" : "Banla"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "videos" && (
        <div className="mt-4 divide-y divide-divider border border-divider">
          {filteredVideos.length === 0 ? (
            <p className="p-6 text-center text-[14px] text-text-2">Henüz video bulunmuyor.</p>
          ) : (
            filteredVideos.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-12 w-20 shrink-0 overflow-hidden rounded-sm bg-black">
                    {v.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={v.isShort ? `/shorts/${v.id}` : `/watch?v=${v.id}`}
                      className="block truncate text-[14px] font-medium text-text hover:underline"
                    >
                      {v.title}
                    </Link>
                    <div className="text-[12px] text-text-2">
                      @{v.channelHandle} · {v.views} görüntüleme · {v.likes} beğeni ·{" "}
                      <span className="font-medium uppercase">{v.isShort ? "Shorts" : "Normal Video"}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void act(
                        { action: "toggle_short", videoId: v.id, on: !v.isShort },
                        v.isShort ? "Normal videoya çevrildi" : "Shorts olarak işaretlendi",
                      )
                    }
                    className="h-8 rounded-sm border border-divider px-2.5 text-[12px] font-medium text-text hover:bg-hover"
                  >
                    {v.isShort ? "Shorts'tan Çıkar" : "Shorts Yap"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act({ action: "delete_video", videoId: v.id }, "Video kalıcı olarak silindi")}
                    className="inline-flex h-8 items-center gap-1 rounded-sm bg-[var(--red)] px-2.5 text-[12px] font-medium text-white"
                  >
                    <DeleteIcon className="h-4 w-4" />
                    Sil
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "comments" && (
        <div className="mt-4 divide-y divide-divider border border-divider">
          {data.comments.length === 0 ? (
            <p className="p-6 text-center text-[14px] text-text-2">Henüz yorum bulunmuyor.</p>
          ) : (
            data.comments.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-text">
                    @{c.authorHandle} <span className="font-normal text-text-2">· {c.videoTitle}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[14px] text-text">{c.body}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void deleteCommentById(c.id)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-sm bg-[var(--red)] px-2.5 text-[12px] font-medium text-white"
                >
                  <DeleteIcon className="h-4 w-4" />
                  Sil
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "words" && (
        <div className="mt-4">
          <div className="mb-4 flex gap-2">
            <input
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              placeholder="Engellenecek kelime..."
              className="h-9 flex-1 rounded-sm border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-[13px] text-text outline-none"
            />
            <button
              type="button"
              disabled={busy || !newWord.trim()}
              onClick={() => {
                const w = newWord;
                setNewWord("");
                void act({ action: "add_word", word: w, on: true }, "Kelime engellendi");
              }}
              className="btn-blue !h-9"
            >
              Ekle
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.blockedWords.length === 0 ? (
              <p className="text-[13px] text-text-2">Henüz yasaklı kelime eklenmedi.</p>
            ) : (
              data.blockedWords.map((w) => (
                <span key={w.word} className="inline-flex items-center gap-2 rounded-full bg-page px-3 py-1 text-[13px] text-text">
                  {w.word}
                  <button
                    type="button"
                    onClick={() => void act({ action: "remove_word", word: w.word, on: false }, "Kelime kaldırıldı")}
                    className="text-text-2 hover:text-[var(--error)]"
                  >
                    ×
                  </button>
                </span>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
