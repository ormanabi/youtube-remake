import Link from "next/link";
import { Suspense } from "react";
import { LiveIcon } from "@/components/icons";
import { LiveCardGrid } from "@/components/live/ChannelLive";
import { listLiveStreams } from "@/lib/live/server";

export const metadata = { title: "Live | YouTube" };

async function LiveDirectory() {
  const { liveNow, recent, notSetUp, now } = await listLiveStreams();

  return (
    <div className="mx-auto max-w-[1284px] px-0 py-6 sm:px-6" data-live-directory>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-0">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-red text-white">
            <LiveIcon className="h-6 w-6" />
          </span>
          <h1 className="text-[24px] font-normal leading-8 text-text">Live</h1>
        </div>
        <Link href="/studio/live" className="btn-blue">
          Go live
        </Link>
      </div>

      {notSetUp ? (
        <div className="px-4 py-12 text-center">
          <p className="text-[16px] text-text">Live streams aren&apos;t set up yet.</p>
          <p className="mt-1 text-[14px] text-text-2">Run supabase/ALL_IN_ONE_SETUP.sql in the Supabase SQL editor.</p>
        </div>
      ) : liveNow.length === 0 && recent.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <LiveIcon className="h-16 w-16 text-text-3" />
          <p className="mt-4 text-[16px] text-text">No one is live right now</p>
          <p className="mt-1 text-[14px] text-text-2">Be the first to start a live broadcast from your browser or OBS.</p>
          <Link href="/studio/live" className="btn-blue mt-5">
            Start streaming
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {liveNow.length > 0 && (
            <section>
              <h2 className="mb-4 px-4 text-[16px] font-medium text-text sm:px-0">Live now</h2>
              <LiveCardGrid cards={liveNow} now={now} />
            </section>
          )}
          {recent.length > 0 && (
            <section>
              <h2 className="mb-4 px-4 text-[16px] font-medium text-text sm:px-0">Recent streams</h2>
              <LiveCardGrid cards={recent} now={now} />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function LivePage() {
  return (
    <Suspense fallback={<div className="p-6 text-[14px] text-text-2">Loading live streams...</div>}>
      <LiveDirectory />
    </Suspense>
  );
}
