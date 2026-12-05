export type PollOption = {
  index: number;
  text: string;
  votes: number;
};

export type CommunityPost = {
  id: string;
  channelId: string;
  channelHandle: string;
  channelName: string;
  channelAvatarUrl: string | null;
  channelVerified?: boolean;
  body: string;
  imageUrl: string | null;
  pollOptions: PollOption[];
  totalVotes: number;
  myVote: number | null;
  likeCount: number;
  likedByMe: boolean;
  isOwner: boolean;
  createdAt: string;
};

export const POST_BODY_MAX = 3000;
export const POLL_OPTION_MAX = 80;
export const POLL_OPTIONS_LIMIT = 4;
