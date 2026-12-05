import { Suspense } from "react";
import { FeedSkeleton, FeedView } from "@/components/feed/FeedView";

export default function Home() {
  return (
    <Suspense fallback={<FeedSkeleton title="Önerilenler" />}>
      <FeedView kind="newest" title="Önerilenler" placeholder={{}} />
    </Suspense>
  );
}
