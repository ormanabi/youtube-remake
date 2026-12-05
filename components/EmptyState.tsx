/**
 * Shown on pages that have no videos yet: centered YouTube-style astronaut
 * illustration with a clean message and no skeleton background cards.
 */
export function EmptyState({
  title = "Burada henüz bir şey yok",
  hint = "Herkese açık videolar yüklendikten sonra burada görünür.",
}: {
  title?: string;
  hint?: string;
  cards?: number;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-140px)] w-full flex-col items-center justify-center px-6 py-12 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/astronaut-empty.png"
        alt=""
        width={220}
        height={220}
        className="h-[200px] w-[200px] select-none object-contain sm:h-[220px] sm:w-[220px]"
      />
      <h1 className="mt-5 text-[20px] font-normal leading-7 text-text">{title}</h1>
      <p className="mt-1.5 max-w-[420px] text-[14px] leading-5 text-text-2">{hint}</p>
    </div>
  );
}
