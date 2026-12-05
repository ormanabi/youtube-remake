import Link from "next/link";

/** The Lahmacun PNG mark and LahmacunTube wordmark. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="LahmacunTube ana sayfa"
      className="flex h-14 items-center gap-1.5 pl-4 pr-3"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/lahmacun.png" alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />
      <span className="text-[20px] font-bold leading-none tracking-[-0.9px] text-text">
        LahmacunTube
      </span>
    </Link>
  );
}
