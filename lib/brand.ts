/**
 * The classic red play-button brand marks, in one place so the header, the
 * favicon, the press kit and the maintenance page all draw the same thing.
 */

/** Both marks are drawn on a 24 by 24 grid. */
export const MARK_VIEWBOX = "0 0 24 24";

/** Classic rounded rectangle play badge, filled with the brand red. */
export const MARK_BLOB =
  "M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42a2.51 2.51 0 0 0-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81a2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81z";

/** The white play triangle centered inside the rounded rectangle. */
export const MARK_WAVE = "M9.75 15.02l5.5-3.02-5.5-3.02v6.04z";

/** The Shorts angled capsule silhouette. */
export const SNIPS_DROP =
  "M17.77 10.32l-1.2-.5L18 9.06a3.74 3.74 0 0 0-3.5-6.62l-6 2.49a3.74 3.74 0 0 0 .23 6.74l1.2.49L8.5 12.9a3.74 3.74 0 0 0 3.5 6.62l6-2.49a3.74 3.74 0 0 0-.23-6.71z";

/** The play triangle inside the Shorts mark. */
export const SNIPS_WAVE = "M10 14.65v-5.3L15 12l-5 2.65z";

/** Brand colors, also set as --mark and --logo-word in app/globals.css. */
export const BRAND = {
  mark: "#ff0000",
  markDark: "#ff0000",
  word: "#030303",
  wordDark: "#ffffff",
} as const;

/** The mark as a standalone SVG string (press kit, favicon, maintenance page). */
export function markSvg(size = 24, color: string = BRAND.mark): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${MARK_VIEWBOX}">` +
    `<path d="${MARK_BLOB}" fill="${color}"/>` +
    `<path d="${MARK_WAVE}" fill="#fff"/>` +
    `</svg>`
  );
}

/** The mark and the classic wordmark. */
export function logoSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="120" viewBox="0 0 185 30">` +
    `<g transform="translate(1 2) scale(1.08)"><path d="${MARK_BLOB}" fill="${BRAND.mark}"/>` +
    `<path d="${MARK_WAVE}" fill="#fff"/></g>` +
    `<text x="30" y="21" font-family="Roboto, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="-1.1" fill="${BRAND.word}">LahmacunTube</text>` +
    `</svg>`
  );
}

/** True when a channel is verified (including the platform owner Gekdake). */
export function isVerifiedChannel(handle?: string | null, verified?: boolean | null): boolean {
  if (verified === true) return true;
  if (!handle) return false;
  return handle.trim().replace(/^@/, "").toLowerCase() === "gekdake";
}
