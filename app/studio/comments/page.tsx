import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChannelMessage } from "@/components/channel/ChannelNotices";
import { StudioComments } from "@/components/comments/StudioComments";
import { studioComments } from "@/lib/comments/server";

export const metadata = { title: "Kanal yorumları | LahmacunTube" };

async function CommentsGate() {
  const state = await studioComments();
  switch (state.kind) {
    case "off":
      return (
        <div data-studio-comments-state="off">
          <ChannelMessage state="off" title="Yorumlar henüz açık değil">
            Yorumlar şu an kapalı.
          </ChannelMessage>
        </div>
      );
    case "no-db":
      return (
        <div data-studio-comments-state="no-db">
          <ChannelMessage state="no-db" title="Veritabanı bağlı değil">
            Videolarınızdaki yorumları görmek için veritabanı bağlantısını etkinleştirin.
          </ChannelMessage>
        </div>
      );
    case "signed-out":
      redirect("/login?next=/studio/comments");
    case "not-set-up":
      return (
        <div data-studio-comments-state="not-set-up">
          <ChannelMessage state="not-set-up" title="Yorumlar henüz kurulmadı">
            Yorum tablosunu oluşturup sayfayı yenileyin.
          </ChannelMessage>
        </div>
      );
    case "ready":
      return (
        <div data-studio-comments-state="ready">
          <StudioComments comments={state.comments} channelDefault={state.channelDefault} now={state.now} />
        </div>
      );
  }
}

export default function StudioCommentsPage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-[24px] font-normal leading-8 text-text">Kanal yorumları</h1>
        <p className="mt-1 text-[14px] text-text-2">Videolarınıza gelen son 50 yorum.</p>
      </div>
      <Suspense fallback={<div className="h-40 rounded-sm bg-skeleton" aria-hidden />}>
        <CommentsGate />
      </Suspense>
    </div>
  );
}
