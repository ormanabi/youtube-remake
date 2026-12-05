export type StreamMode = "webrtc" | "hls";
export type LiveStreamStatus = "live" | "ended";

export type LiveChatMessage = {
  id: string;
  videoId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorHandle: string | null;
  body: string;
  createdAt: string;
};

export type LiveStreamCard = {
  videoId: string;
  title: string;
  thumbnail: string;
  status: LiveStreamStatus;
  streamMode: StreamMode;
  startedAt: string;
  views: number;
  channel: {
    id: string;
    handle: string;
    name: string;
    avatarUrl: string | null;
    verified?: boolean;
  };
};

export const LIVE_CHAT_MAX = 200;
