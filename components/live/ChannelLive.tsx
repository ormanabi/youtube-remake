import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { LiveIcon, VerifiedBadge } from "@/components/icons";
import { Thumb } from "@/components/Thumb";
import type { Channel } from "@/lib/channels/types";
import { listLiveStreams } from "@/lib/live/server";
import type { LiveStreamCard } from "@/lib/live/types";
import { formatViews, timeAgo } from "@/lib/watch/format";

export function LiveCardGrid({ cards, now }: { cards: LiveStreamCard[]; now: number }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {cards.map((c) => (
        <article key={c.videoId} className="flex flex-col" data-live-card={c.videoId}>
          <Link href={`/watch?v=${c.videoId}`} className="relative block aspect-video w-full overflow-hidden bg-skeleton sm:rounded-[2px]">
            <Thumb src={c.thumbnail} alt="" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
            {c.status === "live" ? (
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-[2px] bg-red px-1.5 py-0.5 text-[12px] font-medium uppercase leading-4 text-white">
                <LiveIcon className="h-3.5 w-3.5" />
                Canlı
              </span>
            ) : (
              <span className="absolute bottom-2 right-2 rounded-[2px] bg-black/80 px-1.5 py-0.5 text-[12px] font-medium leading-4 text-white">
                Yayınlandı
              </span>
            )}
          </Link>
          <div className="mt-3 flex gap-3 px-3 sm:px-0">
            <Link href={`/@${c.channel.handle}`} className="mt-0.5 shrink-0">
              <Avatar name={c.channel.name} url={c.channel.avatarUrl} size={36} />
            </Link>
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-[14px] font-medium leading-5 text-text">
                <Link href={`/watch?v=${c.videoId}`}>{c.title}</Link>
              </h3>
              <Link href={`/@${c.channel.handle}`} className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[13px] leading-[18px] text-text-2 hover:text-text">
                <span className="truncate">{c.channel.name}</span>
                {c.channel.verified && <VerifiedBadge className="h-3.5 w-3.5 shrink-0 text-text-2" />}
              </Link>
              <p className="truncate text-[13px] leading-[18px] text-text-2">
                {c.status === "live"
                  ? `${formatViews(c.views)} · Şu an canlı`
                  : `${formatViews(c.views)} · ${timeAgo(c.startedAt, now)} yayınlandı`}
              </p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export async function ChannelLive({ channel, isOwner }: { channel: Channel; isOwner?: boolean }) {
  const { liveNow, recent, notSetUp, now } = await listLiveStreams(channel.id);

  if (notSetUp) {
    return (
      <div className="mx-auto max-w-[1284px] px-4 py-12 text-center sm:px-6">
        <p className="text-[16px] text-text">Live streams aren&apos;t set up yet.</p>
        <p className="mt-1 text-[14px] text-text-2">Run supabase/ALL_IN_ONE_SETUP.sql in the Supabase SQL editor.</p>
      </div>
    );
  }

  if (liveNow.length === 0 && recent.length === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center" data-channel-live="empty">
        <LiveIcon className="h-16 w-16 text-text-3" />
        <p className="mt-4 text-[16px] leading-[22px] text-text">Bu kanalda henüz canlı yayın yok</p>
        {isOwner && (
          <Link href="/studio/live" className="btn-blue mt-4">
            Canlı yayına geç
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1284px] space-y-8 px-0 py-6 sm:px-6" data-channel-live="ready">
      {liveNow.length > 0 && (
        <section>
          <h2 className="mb-4 px-3 text-[16px] font-medium text-text sm:px-0">Şu an canlı</h2>
          <LiveCardGrid cards={liveNow} now={now} />
        </section>
      )}
      {recent.length > 0 && (
        <section>
          <h2 className="mb-4 px-3 text-[16px] font-medium text-text sm:px-0">Geçmiş canlı yayınlar</h2>
          <LiveCardGrid cards={recent} now={now} />
        </section>
      )}
    </div>
  );
}
