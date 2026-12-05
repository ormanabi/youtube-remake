import Link from "next/link";
import { connection } from "next/server";
import { getCurrentUser, toSessionUser } from "@/lib/auth";
import { evaluateAllFlags } from "@/lib/flags";
import { readSupabaseConfig } from "@/lib/supabase/env";
import { AvatarMenu } from "./AvatarMenu";
import { CreateMenu } from "./CreateMenu";
import { DbStatus } from "./DbStatus";
import { AccountCircleIcon } from "./icons";
import { SessionProvider } from "./SessionProvider";
import { SignedOutMenu } from "./SignedOutMenu";
import { NotificationsBell } from "./subscriptions/NotificationsBell";

/**
 * Right side of the top bar. It reads the request (session cookie, flags),
 * so it sits behind a Suspense boundary and streams in. It also hands those
 * values to the browser store for the rest of the page.
 */
export async function TopBarEnd() {
  await connection();
  const config = readSupabaseConfig();
  const user = await getCurrentUser();
  const flags = await evaluateAllFlags(user?.id ?? null);
  const sessionUser = user ? toSessionUser(user) : null;

  return (
    <>
      <SessionProvider config={config} user={sessionUser} flags={flags} />
      {!config && <DbStatus />}
      {flags.upload && <CreateMenu signedIn={Boolean(sessionUser)} />}
      {sessionUser ? (
        <>
          {flags.subscriptions && <NotificationsBell />}
          <AvatarMenu user={sessionUser} email={user?.email ?? null} />
        </>
      ) : (
        <>
          <SignedOutMenu />
          {flags.accounts && <SignInButton />}
        </>
      )}
    </>
  );
}

export function SignInButton() {
  return (
    <Link
      href="/login"
      aria-label="Giriş yap"
      className="ml-1 inline-flex h-9 shrink-0 items-center gap-2 rounded-[2px] border border-[var(--link)] px-[11px] text-[14px] font-medium uppercase text-[var(--link)]"
    >
      <AccountCircleIcon className="h-6 w-6" />
      <span className="hidden sm:inline">Giriş yap</span>
    </Link>
  );
}
