"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { Menu } from "@/components/Menu";
import { useReport } from "@/components/moderation/ReportMenuItem";
import { useFlag, useSession } from "@/lib/store/session";
import { useSubscriptions } from "@/lib/store/subscriptions";
import {
  DeleteIcon,
  LinkIcon,
  LockIcon,
  MoreHorizIcon,
  PlaylistAddIcon,
  ShareIcon,
  VerifiedBadge,
} from "@/components/icons";
import type { WatchEngagement } from "@/lib/engagement/types";
import { formatDate, formatViews } from "@/lib/watch/format";
import type { WatchVideo } from "@/lib/watch/types";
import { SubscribeButton } from "@/components/subscriptions/SubscribeButton";
import { SubscriberCount } from "@/components/subscriptions/SubscriberCount";
import { LikeButtons } from "./LikeButtons";
import { ShareDialog } from "./ShareDialog";

function ActionButton({
  Icon,
  label,
  count,
  onClick,
  title,
  mirror = false,
  ...rest
}: {
  Icon: ComponentType<{ className?: string }>;
  label: string;
  count?: string;
  onClick?: () => void;
  title?: string;
  mirror?: boolean;
} & Record<`data-${string}`, unknown>) {
  const disabled = !onClick;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-label={label}
      className={`flex h-9 items-center gap-1.5 px-1.5 text-[13px] font-medium uppercase tracking-[0.007px] text-text-2 sm:px-2 ${
        disabled ? "cursor-not-allowed opacity-60" : "hover:text-text"
      }`}
      {...rest}
    >
      <Icon className={`h-6 w-6 text-icon ${mirror ? "-scale-x-100" : ""}`} />
      <span className={count === undefined ? "hidden sm:inline" : ""}>{count ?? label}</span>
    </button>
  );
}

function VisibilityNote({ visibility }: { visibility: WatchVideo["visibility"] }) {
  if (visibility === "public") return null;
  const Icon = visibility === "private" ? LockIcon : LinkIcon;
  return (
    <span className="mr-2 inline-flex items-center gap-1 align-middle text-[12px] font-medium uppercase text-text-2">
      <Icon className="h-4 w-4" />
      {visibility}
    </span>
  );
}

/** The description, folded to three lines with SHOW MORE, like 2019. */
function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text]);

  if (!text) return <p className="text-[14px] leading-5 text-text-2">Açıklama yok</p>;
  return (
    <div data-description={open ? "open" : "closed"}>
      <div
        ref={ref}
        className={`whitespace-pre-wrap break-words text-[14px] leading-5 text-text ${open ? "" : "line-clamp-3"}`}
      >
        {text}
      </div>
      {(long || open) && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="mt-2 text-[13px] font-medium uppercase tracking-[0.007px] text-text-2 hover:text-text"
        >
          {open ? "Daha az göster" : "Daha fazla göster"}
        </button>
      )}
    </div>
  );
}

/** Title, the views and date line with the action buttons, the channel row and the description. */
export function VideoInfo({
  video,
  engagement = null,
  children,
}: {
  video: WatchVideo;
  /** Likes for this viewer with the engagement flag on; null keeps the placeholders. */
  engagement?: WatchEngagement | null;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [sharing, setSharing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isAdmin = useSession((s) => s.user?.isAdmin === true);
  const showToast = useSubscriptions((s) => s.showToast);
  const moderation = useFlag("moderation");
  const report = useReport("video", video.id);
  const channelHref = `/@${video.channel.handle}`;
  const canManageVideo = video.isOwner || isAdmin;

  async function handleDeleteVideo() {
    setDeleting(true);
    try {
      const res = await fetch("/api/admin/manage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "delete_video", videoId: video.id }),
      });
      if (res.ok) {
        showToast("Video silindi");
        router.push("/");
        router.refresh();
      } else {
        showToast("Video silinemedi.");
        setDeleting(false);
      }
    } catch {
      showToast("Video silinemedi.");
      setDeleting(false);
    }
  }

  return (
    <div className="px-3 pt-3 tab:px-0 tab:pt-5">
      <h1 data-watch-title className="text-[18px] font-normal leading-[26px] text-text">
        {video.title}
      </h1>

      <div className="flex flex-wrap items-center justify-between gap-y-1 border-b border-divider pb-2 pt-1">
        <p className="py-1 text-[14px] leading-5 text-text-2" data-watch-meta>
          <VisibilityNote visibility={video.visibility} />
          {formatViews(video.views)} · {formatDate(video.date)}
        </p>
        <div className="-mx-1.5 flex items-center sm:mx-0">
          <LikeButtons key={video.id} videoId={video.id} engagement={engagement} />
          <ActionButton Icon={ShareIcon} label="Paylaş" onClick={() => setSharing(true)} mirror data-share />
          <ActionButton Icon={PlaylistAddIcon} label="Kaydet" title="Oynatma listeleri yakında." />
          {moderation && !video.isOwner ? (
            <Menu
              label="Diğer işlemler"
              width={180}
              button={<MoreHorizIcon className="h-6 w-6" />}
              buttonClassName="grid h-9 w-9 place-items-center rounded-full text-icon hover:bg-hover hover:text-text"
            >
              {(close) => report.item(close)}
            </Menu>
          ) : (
            <ActionButton Icon={MoreHorizIcon} label="Diğer işlemler" count="" title="Yakında." />
          )}
        </div>
      </div>

      <div className="border-b border-divider py-4">
        <div className="flex items-start gap-4">
          <Link href={channelHref} className="shrink-0" aria-label={video.channel.name}>
            <Avatar name={video.channel.name} url={video.channel.avatarUrl} size={48} />
          </Link>
          <div className="min-w-0 flex-1">
            <Link href={channelHref} className="block truncate text-[14px] font-medium leading-5 text-text">
              {video.channel.name}
              {video.channel.verified && <VerifiedBadge />}
            </Link>
            <p className="text-[13px] leading-[18px] text-text-2">
              <SubscriberCount channelId={video.channel.id} count={video.channel.subscriberCount} />
            </p>
          </div>
          {canManageVideo ? (
            <div className="flex shrink-0 items-center gap-2">
              {video.isOwner && (
                <Link href="/studio/videos" className="btn-blue shrink-0">
                  Videoyu düzenle
                </Link>
              )}
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-[var(--red)] px-3 text-[13px] font-medium uppercase text-white transition-opacity hover:opacity-90"
              >
                <DeleteIcon className="h-4 w-4" />
                Sil
              </button>
            </div>
          ) : (
            <SubscribeButton channelId={video.channel.id} channelName={video.channel.name} count={video.channel.subscriberCount} />
          )}
        </div>
        <div className="mt-3 tab:ml-16">{children ?? <Description text={video.description} />}</div>
      </div>

      {sharing && <ShareDialog videoId={video.id} title={video.title} onClose={() => setSharing(false)} />}
      {confirmDelete && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/55 p-4" role="dialog" aria-modal aria-label="Videoyu sil">
          <div className="w-full max-w-[400px] rounded-[4px] bg-surface p-6" style={{ boxShadow: "var(--menu-shadow)" }}>
            <h2 className="text-[16px] font-medium text-text">Videoyu kalıcı olarak sil</h2>
            <p className="mt-3 text-[14px] leading-5 text-text-2">
              &ldquo;{video.title}&rdquo; videosunu kalıcı olarak silmek istediğinize emin misiniz?
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn-text" disabled={deleting} onClick={() => setConfirmDelete(false)}>
                İptal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteVideo()}
                className="inline-flex h-9 items-center rounded-[2px] bg-[var(--red)] px-4 text-[14px] font-medium uppercase text-white"
              >
                {deleting ? "Siliniyor..." : "Videoyu sil"}
              </button>
            </div>
          </div>
        </div>
      )}
      {report.dialog}
    </div>
  );
}
