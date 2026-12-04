import { Suspense } from "react";
import { ChannelSkeleton } from "@/components/channel/ChannelNotices";
import { ChannelView } from "@/components/channel/ChannelView";
import { channelPageMetadata } from "@/lib/seo/pages";

// Served at /@handle/live (see the rewrites in next.config.ts).

export async function generateMetadata({ params }: PageProps<"/c/[handle]/live">) {
  return channelPageMetadata((await params).handle, "live");
}

export default function ChannelLivePage({ params }: PageProps<"/c/[handle]/live">) {
  return (
    <Suspense fallback={<ChannelSkeleton />}>
      <ChannelView params={params} tab="live" />
    </Suspense>
  );
}
