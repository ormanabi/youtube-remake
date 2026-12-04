import { Suspense } from "react";
import { ShortsSkeleton, ShortsView } from "@/components/shorts/ShortsView";

export const metadata = { title: "Shorts | YouTube" };

export default function Shorts() {
  return (
    <Suspense fallback={<ShortsSkeleton />}>
      <ShortsView />
    </Suspense>
  );
}
