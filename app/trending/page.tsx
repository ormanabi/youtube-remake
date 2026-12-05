import { Suspense } from "react";
import { FeedSkeleton, FeedView } from "@/components/feed/FeedView";

export const metadata = { title: "Trendler | LahmacunTube" };

export default function Trending() {
  return (
    <Suspense fallback={<FeedSkeleton title="Trendler" />}>
      <FeedView
        kind="trending"
        title="Trendler"
        placeholder={{ title: "Henüz trend olan bir şey yok.", hint: "Videolar yüklendikçe trendler burada görünür." }}
      />
    </Suspense>
  );
}
