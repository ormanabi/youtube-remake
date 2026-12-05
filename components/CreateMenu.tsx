"use client";

import Link from "next/link";
import { LiveIcon, UploadIcon } from "./icons";
import { Menu } from "./Menu";

/**
 * The 2019 camera+ ("Create") button in the top bar: opens a small menu with
 * "Upload video" and "Go live".
 */
export function CreateMenu({ signedIn }: { signedIn: boolean }) {
  const uploadHref = signedIn ? "/upload" : "/login?next=/upload";
  const liveHref = signedIn ? "/studio/live" : "/login?next=/studio/live";

  return (
    <Menu
      label="Oluştur"
      width={184}
      buttonClassName="hidden h-10 w-10 place-items-center rounded-full text-icon hover:bg-hover sm:grid"
      button={<UploadIcon className="h-6 w-6" />}
    >
      {(close) => (
        <div className="py-2">
          <Link
            href={uploadHref}
            prefetch={false}
            onClick={close}
            role="menuitem"
            className="flex h-10 items-center gap-4 px-4 text-[14px] text-text hover:bg-hover"
          >
            <UploadIcon className="h-6 w-6 text-icon" />
            <span>Video yükle</span>
          </Link>
          <Link
            href={liveHref}
            prefetch={false}
            onClick={close}
            role="menuitem"
            className="flex h-10 items-center gap-4 px-4 text-[14px] text-text hover:bg-hover"
          >
            <LiveIcon className="h-6 w-6 text-[var(--mark)]" />
            <span>Canlı yayın aç</span>
          </Link>
        </div>
      )}
    </Menu>
  );
}
