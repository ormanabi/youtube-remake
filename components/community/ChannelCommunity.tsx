import type { Channel } from "@/lib/channels/types";
import { channelCommunityPosts } from "@/lib/community/server";
import { CommunityTabClient } from "./CommunityTab";

export async function ChannelCommunity({ channel, isOwner }: { channel: Channel; isOwner?: boolean }) {
  const { posts, preview, notSetUp, now } = await channelCommunityPosts(channel);
  return (
    <CommunityTabClient
      channel={channel}
      initialPosts={posts}
      isOwner={isOwner}
      preview={preview}
      notSetUp={notSetUp}
      now={now}
    />
  );
}
