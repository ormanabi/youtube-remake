import { Suspense } from "react";
import { ChannelSkeleton } from "@/components/channel/ChannelNotices";
import { ChannelView } from "@/components/channel/ChannelView";
import { channelPageMetadata } from "@/lib/seo/pages";

// Served at /@handle/community (see the rewrites in next.config.ts).

export async function generateMetadata({ params }: PageProps<"/c/[handle]/community">) {
  return channelPageMetadata((await params).handle, "community");
}

export default function ChannelCommunityPage({ params }: PageProps<"/c/[handle]/community">) {
  return (
    <Suspense fallback={<ChannelSkeleton />}>
      <ChannelView params={params} tab="community" />
    </Suspense>
  );
}
