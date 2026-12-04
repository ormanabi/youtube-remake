import Link from "next/link";
import { LogoMark } from "./icons";

/** The classic red play mark and YouTube wordmark. */
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label="YouTube home"
      className="flex h-14 items-center gap-1 pl-4 pr-3"
    >
      <LogoMark className="h-7 w-7" />
      <span className="text-[20px] font-bold leading-none tracking-[-1.1px] text-text">
        YouTube
      </span>
    </Link>
  );
}
