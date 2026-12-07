import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LiveStudio } from "@/components/live/LiveStudio";
import { getCurrentUser } from "@/lib/auth";
import { readSupabaseConfig } from "@/lib/supabase/env";

export const metadata = { title: "Canlı yayın aç | LahmacunTube", robots: { index: false } };

async function StudioLiveContent() {
  await connection();
  if (!readSupabaseConfig()) {
    return <LiveStudio preview />;
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/studio/live");
  if (!user.onboarded) redirect("/welcome?next=/studio/live");
  return <LiveStudio />;
}

export default function StudioLivePage() {
  return (
    <Suspense fallback={<div className="p-6 text-[14px] text-text-2">Canlı Yayın Kontrol Odası yükleniyor...</div>}>
      <StudioLiveContent />
    </Suspense>
  );
}
