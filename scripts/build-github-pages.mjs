#!/usr/bin/env node
// Builds the standalone 24/7 GitHub Pages bundle into `pages-dist/` so
// https://ormanabi.github.io/youtube-remake/ runs permanently with:
//   - Zero-glitch custom 2019-2020 YouTube player (8K 240fps quality selector, never restarts on UI updates)
//   - Official symmetric YouTube Shorts icon + full 9:16 vertical Shorts feed & Shorts uploader
//   - Pro multi-step Studio Uploader (drag & drop, 3-frame thumbnail picker, custom cover, Shorts/8K 240fps)
//   - Video editing & deletion everywhere (Watch, Cards, Shorts, Studio, Admin)
//   - Full Admin Panel for Gekdake & added admins (ban/unban, add/remove admin, verified badge, content moderation)
//   - Polished 2019-2020 YouTube micro-animations with 100% original colors & layout preserved.

import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pubDir = join(root, "public");
const distDir = join(root, "pages-dist");

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const asset of ["lahmacun.png", "astronaut-empty.png", "cloud-state.json"]) {
  const src = join(pubDir, asset);
  if (existsSync(src)) {
    copyFileSync(src, join(distDir, asset));
  }
}

if (!existsSync(join(distDir, "cloud-state.json"))) {
  writeFileSync(
    join(distDir, "cloud-state.json"),
    JSON.stringify({ version: 1, syncedAt: new Date().toISOString(), channels: [], videos: [], comments: [], communityPosts: [] }, null, 2) + "\n",
  );
}

writeFileSync(join(distDir, ".nojekyll"), "");

const stylesCss = `
:root {
  --bg-page: #f9f9f9;
  --bg-surface: #ffffff;
  --bg-hover: #f2f2f2;
  --bg-active: #e5e5e5;
  --bg-sub: #ececec;
  --text-1: #030303;
  --text-2: #606060;
  --text-3: #717171;
  --icon: #606060;
  --divider: #e5e5e5;
  --input-border: #cccccc;
  --input-bg: #ffffff;
  --search-btn: #f8f8f8;
  --search-btn-border: #d3d3d3;
  --link: #065fd4;
  --red: #cc0000;
  --mark: #ff0000;
  --skeleton: #e8e8e8;
  --menu-shadow: 0 4px 32px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(0, 0, 0, 0.08);
  color-scheme: light;
}
html.dark {
  --bg-page: #181818;
  --bg-surface: #202020;
  --bg-hover: #303030;
  --bg-active: #383838;
  --bg-sub: #383838;
  --text-1: #ffffff;
  --text-2: #aaaaaa;
  --text-3: #8a8a8a;
  --icon: #909090;
  --divider: #383838;
  --input-border: #303030;
  --input-bg: #121212;
  --search-btn: #323232;
  --search-btn-border: #303030;
  --link: #3ea6ff;
  --red: #cc0000;
  --mark: #ff0000;
  --skeleton: #303030;
  --menu-shadow: 0 4px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.1);
  color-scheme: dark;
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--bg-page);
  color: var(--text-1);
  font-family: Roboto, Arial, sans-serif;
  font-size: 14px;
  -webkit-font-smoothing: antialiased;
}
button, input, textarea, select { font-family: inherit; }
a { color: inherit; text-decoration: none; }

/* Animations */
@keyframes ytThumbPop {
  0% { transform: scale(1); }
  40% { transform: scale(1.28) rotate(-12deg); }
  75% { transform: scale(0.94) rotate(4deg); }
  100% { transform: scale(1) rotate(0deg); }
}
@keyframes ytMenuIn {
  from { opacity: 0; transform: translateY(-6px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes ytModalIn {
  from { opacity: 0; transform: scale(0.95) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
@keyframes ytCardIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes ytCenterBezel {
  0% { opacity: 0.95; transform: translate(-50%, -50%) scale(0.75); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.55); }
}
@keyframes ytHeartBurst {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.4) rotate(-12deg); }
  35% { opacity: 1; transform: translate(-50%, -50%) scale(1.25) rotate(6deg); }
  75% { opacity: 1; transform: translate(-50%, -58%) scale(1.05) rotate(0deg); }
  100% { opacity: 0; transform: translate(-50%, -72%) scale(1.3); }
}
@keyframes ytToastIn {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes ytFastPulse {
  0%, 100% { opacity: 0.45; transform: translateX(0); }
  50% { opacity: 1; transform: translateX(2px); }
}
.ytp-hold-2x {
  position: absolute;
  left: 50%;
  top: 14px;
  transform: translateX(-50%);
  background: rgba(12, 12, 12, 0.8);
  backdrop-filter: blur(6px);
  color: #fff;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  z-index: 24;
  pointer-events: none;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.35);
  animation: ytMenuIn 120ms ease;
}
.ytp-hold-2x .ff-arrows {
  display: inline-block;
  letter-spacing: -2px;
  animation: ytFastPulse 620ms ease-in-out infinite;
}
@keyframes ytSpin {
  to { transform: rotate(360deg); }
}
@keyframes ytUploadBounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}

/* Top Red Navigation Progress Bar */
#yt-progress {
  position: fixed;
  top: 0; left: 0;
  height: 2px;
  width: 0%;
  background: var(--mark);
  z-index: 150;
  pointer-events: none;
  opacity: 0;
  transition: width 260ms cubic-bezier(0.2, 0, 0, 1), opacity 220ms ease;
  box-shadow: 0 0 8px rgba(255, 0, 0, 0.55);
}

/* TopBar */
.topbar {
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 56px;
  background: var(--bg-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  z-index: 60;
  border-bottom: 1px solid var(--divider);
}
.topbar-left, .topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.icon-btn {
  width: 40px; height: 40px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--icon);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  position: relative;
  transition: background-color 150ms ease, transform 120ms ease, color 150ms ease;
}
.icon-btn:hover { background: var(--bg-hover); color: var(--text-1); }
.icon-btn:active { transform: scale(0.93); }

.logo-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 8px 0 4px;
}
.logo-link img {
  width: 28px; height: 28px;
  object-fit: contain;
  transition: transform 200ms cubic-bezier(0.2, 0, 0, 1);
}
.logo-link:hover img { transform: scale(1.08) rotate(-4deg); }
.logo-word {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.6px;
  color: var(--text-1);
}

.search-wrap {
  display: flex;
  align-items: center;
  flex: 1;
  max-width: 640px;
  margin: 0 auto;
  padding: 0 16px;
}
.search-form {
  display: flex;
  flex: 1;
  height: 36px;
}
.search-input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--input-border);
  border-radius: 2px 0 0 2px;
  background: var(--input-bg);
  color: var(--text-1);
  font-size: 16px;
  outline: none;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}
.search-input:focus {
  border-color: #1c62b9;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
}
.search-submit {
  width: 64px;
  height: 36px;
  border: 1px solid var(--search-btn-border);
  border-left: none;
  border-radius: 0 2px 2px 0;
  background: var(--search-btn);
  color: var(--text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 150ms ease, color 150ms ease;
}
.search-submit:hover { color: var(--text-1); background: var(--bg-hover); }

.signin-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--link);
  border-radius: 2px;
  color: var(--link);
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 150ms ease;
}
.signin-btn:hover { background: rgba(6, 95, 212, 0.06); }

/* App Shell & Guide */
.app-shell {
  display: flex;
  padding-top: 56px;
  min-height: 100vh;
}
.guide {
  width: 240px;
  flex-shrink: 0;
  background: var(--bg-surface);
  height: calc(100vh - 56px);
  position: sticky;
  top: 56px;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 12px 0;
  transition: width 200ms cubic-bezier(0.2, 0, 0, 1);
}
.guide.collapsed { width: 72px; }
.guide-sec { padding: 0 0 12px; border-bottom: 1px solid var(--divider); margin-bottom: 12px; }
.guide-sec:last-child { border-bottom: none; }
.guide-title {
  padding: 4px 24px 8px;
  font-size: 13px;
  font-weight: 500;
  text-transform: uppercase;
  color: var(--text-2);
}
.guide-item {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 40px;
  padding: 0 24px;
  font-size: 14px;
  color: var(--text-1);
  cursor: pointer;
  border: none;
  background: transparent;
  width: 100%;
  text-align: left;
  transition: background-color 140ms ease;
}
.guide-item svg { flex-shrink: 0; color: var(--icon); transition: transform 160ms ease, color 140ms ease; }
.guide-item:hover { background: var(--bg-hover); }
.guide-item:hover svg { transform: scale(1.06); }
.guide-item.active { background: var(--bg-active); font-weight: 500; }
.guide-item.active svg { color: var(--mark); }
.guide.collapsed .guide-item {
  flex-direction: column;
  gap: 5px;
  height: 70px;
  justify-content: center;
  padding: 0 4px;
  font-size: 10px;
  text-align: center;
}
.guide.collapsed .guide-title, .guide.collapsed .guide-subs { display: none; }

.main-area {
  flex: 1;
  min-width: 0;
  width: 100%;
}

/* Video Grid & Animated Cards */
.feed-wrap { padding: 24px; width: 100%; }
.feed-heading { font-size: 20px; font-weight: 500; margin: 0 0 18px; }
.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(292px, 1fr));
  gap: 28px 16px;
  width: 100%;
}
.vcard {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  animation: ytCardIn 240ms cubic-bezier(0.2, 0, 0, 1) both;
}
.vthumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  overflow: hidden;
  border-radius: 2px;
}
.vthumb-wrap img, .vthumb-wrap video.vpreview {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 260ms cubic-bezier(0.2, 0, 0, 1);
}
.vcard:hover .vthumb-wrap img { transform: scale(1.03); }
.vthumb-wrap video.vpreview {
  position: absolute;
  inset: 0;
  z-index: 2;
  background: #000;
}
.vduration {
  position: absolute;
  right: 4px; bottom: 4px;
  z-index: 3;
  background: rgba(0, 0, 0, 0.84);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  padding: 2px 4px;
  border-radius: 2px;
}
.vqbadge {
  display: inline-block;
  padding: 1px 4px;
  border-radius: 2px;
  background: var(--bg-sub);
  color: var(--text-2);
  font-size: 11px;
  font-weight: 600;
  margin-top: 4px;
  margin-right: 4px;
}
.vmeta { display: flex; gap: 12px; margin-top: 12px; align-items: flex-start; }
.vtitle {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.vsub {
  margin-top: 4px;
  font-size: 13px;
  line-height: 18px;
  color: var(--text-2);
}

/* Avatar & Verified */
.avatar {
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  color: #fff;
  font-weight: 500;
  user-select: none;
  overflow: hidden;
}
.vbadge {
  display: inline-flex;
  vertical-align: middle;
  margin-left: 4px;
  color: var(--text-2);
}

/* Empty State (Astronaut) */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 64px 24px;
  text-align: center;
  animation: ytCardIn 260ms cubic-bezier(0.2, 0, 0, 1);
}
.empty-state img {
  width: 180px;
  height: 180px;
  object-fit: contain;
  margin-bottom: 16px;
}
.empty-state h2 { font-size: 20px; font-weight: 400; margin: 0 0 8px; }
.empty-state p { font-size: 14px; color: var(--text-2); margin: 0; max-width: 420px; }

/* Watch Page & Custom Pro 8K 240fps Player */
.watch-wrap {
  max-width: 1720px;
  margin: 0 auto;
  padding: 24px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 402px;
  gap: 24px;
}
.watch-wrap.theater {
  grid-template-columns: 1fr;
  padding-top: 0;
}
.watch-wrap.theater .watch-player-col {
  max-width: 100%;
}
.watch-wrap.theater .ytp-shell {
  aspect-ratio: auto;
  height: min(62vw, calc(100vh - 168px));
  min-height: 460px;
  border-radius: 0;
}
.watch-lower-grid {
  display: contents;
}
.watch-wrap.theater .watch-lower-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 402px;
  gap: 24px;
  max-width: 1680px;
  margin: 0 auto;
  width: 100%;
}

.ytp-shell {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  overflow: hidden;
  user-select: none;
  color: #fff;
}
.ytp-shell.hide-cursor { cursor: none; }
.ytp-shell video {
  width: 100%; height: 100%;
  display: block;
  object-fit: contain;
  background: #000;
}
.ytp-shell.ultra-8k video {
  filter: contrast(1.035) saturate(1.045);
}
.ytp-bezel {
  position: absolute;
  left: 50%; top: 50%;
  width: 68px; height: 68px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.65);
  display: grid;
  place-items: center;
  pointer-events: none;
  z-index: 15;
  animation: ytCenterBezel 480ms cubic-bezier(0.2, 0, 0, 1) forwards;
}
.ytp-spinner {
  position: absolute;
  left: 50%; top: 50%;
  width: 56px; height: 56px;
  margin: -28px 0 0 -28px;
  border-radius: 50%;
  border: 4px solid rgba(255, 255, 255, 0.25);
  border-top-color: #fff;
  animation: ytSpin 750ms linear infinite;
  pointer-events: none;
  z-index: 14;
}
.ytp-note {
  position: absolute;
  left: 50%; top: 12%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.76);
  padding: 7px 14px;
  border-radius: 3px;
  font-size: 14px;
  font-weight: 500;
  pointer-events: none;
  z-index: 18;
  animation: ytMenuIn 140ms ease;
}
.ytp-nerds {
  position: absolute;
  left: 12px; top: 12px;
  background: rgba(18, 18, 18, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 10px 14px;
  border-radius: 3px;
  font-family: monospace;
  font-size: 11px;
  line-height: 1.55;
  z-index: 22;
  min-width: 280px;
}

.ytp-chrome {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  padding-top: 44px;
  background: linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0.28) 58%, transparent);
  transition: opacity 200ms ease;
  z-index: 16;
}
.ytp-chrome.hidden { opacity: 0; pointer-events: none; }

.ytp-progress-area {
  position: relative;
  margin: 0 12px;
  height: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
}
.ytp-track {
  position: relative;
  width: 100%;
  height: 3px;
  background: rgba(255, 255, 255, 0.24);
  transition: height 120ms ease;
}
.ytp-progress-area:hover .ytp-track { height: 5px; }
.ytp-buf { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255, 255, 255, 0.42); }
.ytp-hov { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(255, 255, 255, 0.52); }
.ytp-play-bar { position: absolute; left: 0; top: 0; bottom: 0; background: var(--mark); }
.ytp-scrubber {
  position: absolute;
  top: 50%;
  width: 13px; height: 13px;
  border-radius: 50%;
  background: var(--mark);
  transform: translate(-50%, -50%) scale(0);
  transition: transform 120ms ease;
}
.ytp-progress-area:hover .ytp-scrubber { transform: translate(-50%, -50%) scale(1); }
.ytp-hover-time {
  position: absolute;
  bottom: 22px;
  transform: translateX(-50%);
  background: rgba(18, 18, 18, 0.9);
  color: #fff;
  padding: 3px 7px;
  border-radius: 2px;
  font-size: 12px;
  font-weight: 500;
  pointer-events: none;
  display: none;
}

.ytp-controls {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 10px;
}
.ytp-btn {
  width: 42px; height: 40px;
  border: none;
  background: transparent;
  color: #eee;
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  position: relative;
  opacity: 0.9;
  transition: opacity 120ms ease, transform 120ms ease;
}
.ytp-btn:hover { opacity: 1; }
.ytp-btn:active { transform: scale(0.92); }
.ytp-qtag {
  position: absolute;
  right: 3px; top: 5px;
  background: var(--mark);
  color: #fff;
  font-size: 8px;
  font-weight: 700;
  line-height: 10px;
  padding: 1px 2.5px;
  border-radius: 1px;
}
.ytp-vol-box { display: flex; align-items: center; }
.ytp-vol-slider-wrap {
  width: 0;
  overflow: hidden;
  transition: width 180ms cubic-bezier(0.2, 0, 0, 1);
  display: flex;
  align-items: center;
}
.ytp-vol-box:hover .ytp-vol-slider-wrap { width: 62px; }
.ytp-vol-range {
  width: 54px;
  accent-color: #fff;
  cursor: pointer;
}
.ytp-time {
  font-size: 13px;
  color: #eee;
  padding: 0 10px;
  white-space: nowrap;
}
.ytp-right { margin-left: auto; display: flex; align-items: center; }

.ytp-menu {
  position: absolute;
  right: 12px;
  bottom: 52px;
  min-width: 256px;
  background: rgba(24, 24, 24, 0.94);
  backdrop-filter: blur(8px);
  border-radius: 2px;
  padding: 6px 0;
  z-index: 25;
  animation: ytMenuIn 150ms cubic-bezier(0.2, 0, 0, 1);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
}
.ytp-mrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 38px;
  padding: 0 16px;
  border: none;
  background: transparent;
  color: #eee;
  font-size: 13px;
  cursor: pointer;
  text-align: left;
}
.ytp-mrow:hover { background: rgba(255, 255, 255, 0.12); }
.ytp-mhead {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 40px;
  padding: 0 12px;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  margin-bottom: 4px;
}

/* Watch Meta & Actions */
.watch-title { font-size: 18px; font-weight: 400; line-height: 26px; margin: 16px 0 4px; }
.watch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 1px solid var(--divider);
  padding-bottom: 8px;
}
.watch-views { font-size: 14px; color: var(--text-2); }
.watch-actions { display: flex; align-items: center; gap: 4px; position: relative; }
.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 10px;
  border: none;
  background: transparent;
  color: var(--text-2);
  font-size: 13px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  border-radius: 2px;
  transition: background-color 140ms ease, color 140ms ease, transform 120ms ease;
}
.act-btn:hover { color: var(--text-1); background: var(--bg-hover); }
.act-btn.on { color: var(--link); }
.act-btn.on.pop svg { animation: ytThumbPop 300ms cubic-bezier(0.2, 0, 0, 1); }
.like-group { position: relative; display: inline-flex; align-items: center; }
.like-ratio {
  position: absolute;
  left: 8px; right: 8px; bottom: -9px;
  height: 2px;
  background: var(--bg-active);
}
.like-ratio > div { height: 100%; background: var(--link); transition: width 220ms ease; }

.chan-row {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--divider);
}
.sub-btn {
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 2px;
  background: var(--red);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 160ms ease, transform 120ms ease;
}
.sub-btn:active { transform: scale(0.96); }
.sub-btn.subscribed {
  background: var(--bg-sub);
  color: var(--text-2);
}
.btn-blue {
  height: 36px;
  padding: 0 16px;
  border: none;
  border-radius: 2px;
  background: var(--link);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  transition: opacity 150ms ease, transform 120ms ease;
}
.btn-blue:hover { opacity: 0.92; }
.btn-blue:active { transform: scale(0.97); }
.btn-blue:disabled { opacity: 0.5; cursor: default; }
.btn-red {
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 2px;
  background: var(--red);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.btn-text {
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 2px;
  background: transparent;
  color: var(--text-2);
  font-size: 14px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 140ms ease, color 140ms ease;
}
.btn-text:hover { background: var(--bg-hover); color: var(--text-1); }

/* Comments */
.comments-sec { padding: 24px 0 40px; }
.comments-head { display: flex; align-items: center; gap: 24px; margin-bottom: 24px; }
.comments-count { font-size: 16px; font-weight: 400; margin: 0; }
.cbox { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 20px; }
.cbox-main { flex: 1; min-width: 0; }
.cbox-input {
  width: 100%;
  border: none;
  border-bottom: 1px solid var(--divider);
  background: transparent;
  color: var(--text-1);
  font-size: 14px;
  line-height: 20px;
  padding: 4px 0 6px;
  resize: vertical;
  outline: none;
  transition: border-color 160ms ease;
}
.cbox-input:focus { border-bottom: 2px solid var(--text-1); margin-bottom: -1px; }
.cbox-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }

.citem { display: flex; gap: 16px; margin-top: 16px; animation: ytCardIn 180ms ease; }
.citem.reply { margin-top: 12px; gap: 12px; }
.cmain { flex: 1; min-width: 0; }
.cpinned { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--text-2); margin-bottom: 3px; }
.chead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cauthor { font-size: 13px; font-weight: 500; color: var(--text-1); }
.cauthor.owner { background: var(--bg-sub); padding: 1px 7px; border-radius: 12px; }
.ctime { font-size: 12px; color: var(--text-2); margin-left: 6px; font-weight: 400; }
.cbody { font-size: 14px; line-height: 20px; white-space: pre-wrap; word-break: break-word; margin-top: 3px; }
.cbar { display: flex; align-items: center; gap: 2px; margin-top: 4px; margin-left: -6px; }
.cbtn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 8px;
  border: none;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  border-radius: 2px;
  transition: background-color 140ms ease, color 140ms ease;
}
.cbtn:hover { color: var(--text-1); background: var(--bg-hover); }
.cbtn.on { color: var(--link); }
.cbtn.on svg { animation: ytThumbPop 280ms cubic-bezier(0.2, 0, 0, 1); }
.cheart {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 28px; height: 28px;
  border: none;
  background: transparent;
  cursor: pointer;
}
.cheart-dot {
  position: absolute;
  right: 1px; bottom: 1px;
  color: #ff0000;
  font-size: 11px;
  line-height: 1;
}
.creplies-wrap {
  margin-top: 6px;
  padding-left: 14px;
  border-left: 2px solid var(--divider);
}
.creplies-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 8px;
  margin-left: -8px;
  border: none;
  background: transparent;
  color: var(--link);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

/* Up Next */
.upnext-item {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
  cursor: pointer;
  padding: 4px;
  border-radius: 2px;
  transition: background-color 140ms ease;
}
.upnext-item:hover { background: var(--bg-hover); }
.upnext-thumb { position: relative; width: 168px; aspect-ratio: 16 / 9; background: #000; flex-shrink: 0; overflow: hidden; border-radius: 2px; }
.upnext-thumb img { width: 100%; height: 100%; object-fit: cover; transition: transform 200ms ease; }
.upnext-item:hover .upnext-thumb img { transform: scale(1.04); }

/* Vertical 9:16 Shorts Feed */
.shorts-stage {
  height: calc(100vh - 56px);
  overflow-y: scroll;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;
  background: var(--bg-page);
}
.shorts-stage::-webkit-scrollbar { display: none; }
.short-slide {
  height: calc(100vh - 56px);
  scroll-snap-align: start;
  scroll-snap-stop: always;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 16px;
  position: relative;
}
.short-frame {
  position: relative;
  height: 100%;
  aspect-ratio: 9 / 16;
  max-width: 100%;
  background: #000;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
}
.short-frame video {
  width: 100%; height: 100%;
  object-fit: cover;
  display: block;
}
.short-overlay {
  position: absolute;
  left: 0; right: 0; bottom: 0;
  padding: 48px 16px 18px;
  background: linear-gradient(to top, rgba(0,0,0,0.82), transparent);
  color: #fff;
  pointer-events: none;
}
.short-overlay > * { pointer-events: auto; }
.short-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  align-self: flex-end;
  padding-bottom: 12px;
}
.srail-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--text-1);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
}
.srail-circle {
  width: 48px; height: 48px;
  border-radius: 50%;
  background: var(--bg-sub);
  display: grid;
  place-items: center;
  transition: transform 140ms ease, background-color 140ms ease;
}
.srail-btn:hover .srail-circle { background: var(--bg-active); transform: scale(1.06); }
.srail-btn.on .srail-circle { background: var(--link); color: #fff; }
.srail-btn.on svg { animation: ytThumbPop 280ms ease; }
.short-heart-pop {
  position: absolute;
  left: 50%; top: 50%;
  font-size: 76px;
  color: #ff0000;
  pointer-events: none;
  z-index: 20;
  animation: ytHeartBurst 680ms cubic-bezier(0.2, 0, 0, 1) forwards;
}

/* Dropdown & Modals */
.menu-wrap { position: relative; }
.dropdown {
  position: absolute;
  right: 0; top: calc(100% + 4px);
  min-width: 224px;
  background: var(--bg-surface);
  box-shadow: var(--menu-shadow);
  border: 1px solid var(--divider);
  border-radius: 2px;
  padding: 6px 0;
  z-index: 90;
  animation: ytMenuIn 150ms cubic-bezier(0.2, 0, 0, 1);
}
.drop-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  border: none;
  background: transparent;
  color: var(--text-1);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease;
}
.drop-item:hover { background: var(--bg-hover); }

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.58);
  display: grid;
  place-items: center;
  padding: 16px;
  z-index: 110;
  overflow-y: auto;
}
.modal-card {
  width: 100%;
  max-width: 440px;
  background: var(--bg-surface);
  border: 1px solid var(--divider);
  border-radius: 4px;
  padding: 24px;
  box-shadow: var(--menu-shadow);
  animation: ytModalIn 180ms cubic-bezier(0.2, 0, 0, 1);
}
.modal-card.studio-upload {
  max-width: 900px;
  padding: 0;
  overflow: hidden;
}
.up-dropzone {
  margin: 20px;
  min-height: 340px;
  border: 2px dashed var(--divider);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
  text-align: center;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.up-dropzone.drag {
  border-color: var(--link);
  background: rgba(6, 95, 212, 0.06);
}
.up-circle {
  width: 118px; height: 118px;
  border-radius: 50%;
  background: var(--bg-hover);
  color: var(--text-3);
  display: grid;
  place-items: center;
  border: none;
  cursor: pointer;
  margin-bottom: 18px;
  transition: background-color 160ms ease, color 160ms ease, transform 160ms ease;
}
.up-circle:hover, .up-dropzone.drag .up-circle {
  background: var(--link);
  color: #fff;
}
.up-dropzone.drag .up-circle svg { animation: ytUploadBounce 700ms ease infinite; }

.thumb-pick-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-top: 8px;
}
.thumb-option {
  aspect-ratio: 16 / 9;
  border: 2px solid var(--divider);
  border-radius: 2px;
  overflow: hidden;
  cursor: pointer;
  background: #000;
  padding: 0;
  position: relative;
}
.thumb-option.selected { border-color: var(--link); box-shadow: 0 0 0 1px var(--link); }
.thumb-option img { width: 100%; height: 100%; object-fit: cover; display: block; }

.field { margin-bottom: 14px; }
.field label { display: block; font-size: 13px; color: var(--text-2); margin-bottom: 5px; font-weight: 500; }
.field input, .field textarea, .field select {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--input-border);
  border-radius: 3px;
  background: var(--input-bg);
  color: var(--text-1);
  font-size: 14px;
  outline: none;
}
.field input:focus, .field textarea:focus, .field select:focus { border-color: var(--link); }

/* Channel & Admin Tables */
.chan-banner { width: 100%; height: 168px; background: linear-gradient(120deg, #2b2b2b, #444); object-fit: cover; display: block; }
.chan-header {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px 24px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}
.chan-tabs {
  max-width: 1280px;
  margin: 12px auto 0;
  padding: 0 24px;
  display: flex;
  gap: 24px;
  border-bottom: 1px solid var(--divider);
}
.chan-tab {
  height: 44px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-2);
  font-size: 14px;
  font-weight: 500;
  text-transform: uppercase;
  cursor: pointer;
}
.chan-tab.active { color: var(--text-1); border-bottom-color: var(--text-1); }

.admin-wrap { max-width: 1240px; margin: 0 auto; padding: 24px; }
.admin-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--divider);
  border-radius: 3px;
  padding: 16px;
}
.stat-num { font-size: 26px; font-weight: 700; }
.stat-lbl { font-size: 12px; text-transform: uppercase; color: var(--text-2); margin-top: 4px; }
.admin-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg-surface);
  border: 1px solid var(--divider);
  border-bottom: none;
}
.admin-row:last-child { border-bottom: 1px solid var(--divider); }
.pill {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 2px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  color: #fff;
  margin-left: 6px;
}

.toast {
  position: fixed;
  left: 24px; bottom: 24px;
  background: #323232;
  color: #fff;
  padding: 12px 18px;
  border-radius: 2px;
  font-size: 14px;
  z-index: 160;
  box-shadow: 0 4px 14px rgba(0,0,0,0.35);
  animation: ytToastIn 180ms cubic-bezier(0.2, 0, 0, 1);
}

@media (max-width: 1024px) {
  .watch-wrap, .watch-wrap.theater .watch-lower-grid { grid-template-columns: 1fr; padding: 12px; }
  .guide { display: none; }
  .guide.mobile-open {
    display: block;
    position: fixed;
    left: 0; top: 56px; bottom: 0;
    width: 240px;
    z-index: 80;
    box-shadow: var(--menu-shadow);
  }
  .thumb-pick-grid { grid-template-columns: repeat(2, 1fr); }
}
`;

const appJs = `
(function () {
  const BASE = location.pathname.startsWith("/youtube-remake") ? "/youtube-remake" : "";
  const RELEASE_API = "https://api.github.com/repos/ormanabi/youtube-remake/releases/tags/media-cdn";
  const STORAGE_KEY = "lahmacuntube_state_v3";

  // Symmetric official YouTube Shorts capsule (L6 6.94 .. L6 14.93) with dead-center play triangle (M10 9.35L15 12l-5 2.65V9.35z)
  const SHORTS_OUTLINE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M17.77 10.32l-1.2-.5L18 9.06a3.74 3.74 0 0 0-3.5-6.62L6 6.94a3.74 3.74 0 0 0 .23 6.74l1.2.49L6 14.93a3.75 3.75 0 0 0 3.5 6.63l8.5-4.5a3.74 3.74 0 0 0-.23-6.74z" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 9.35L15 12l-5 2.65V9.35z" fill="currentColor"/></svg>';
  const SHORTS_ACTIVE = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M17.77 10.32l-1.2-.5L18 9.06a3.74 3.74 0 0 0-3.5-6.62L6 6.94a3.74 3.74 0 0 0 .23 6.74l1.2.49L6 14.93a3.75 3.75 0 0 0 3.5 6.63l8.5-4.5a3.74 3.74 0 0 0-.23-6.74z" fill="#ff0000"/><path d="M10 9.35L15 12l-5 2.65V9.35z" fill="#ffffff"/></svg>';

  const ICONS = {
    menu: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
    upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4zM14 13h-3v3H9v-3H6v-2h3V8h2v3h3v2z"/></svg>',
    uploadArrow: '<svg width="52" height="52" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/></svg>',
    theme: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>',
    home: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>',
    trending: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"/></svg>',
    subs: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M20 8H4V6h16v2zm-2-6H6v2h12V2zm4 10v8c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2v-8c0-1.1.9-2 2-2h16c1.1 0 2 .9 2 2zm-6 4l-6-3.27v6.53L16 16z"/></svg>',
    history: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>',
    studio: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 14H7v-4h4v4zm0-6H7V7h4v4zm6 6h-4v-6h4v6zm0-8h-4V7h4v2z"/></svg>',
    shield: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/></svg>',
    thumbUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>',
    thumbDown: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>',
    share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z"/></svg>',
    verified: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7L6 12.6l1.5-1.5 2.6 2.6 6.4-6.4 1.5 1.5-7.9 7.9z"/></svg>',
    more: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
    pin: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>',
    trash: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
    comment: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>',
    play: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
    replay: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/></svg>',
    volUp: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
    volOff: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
    gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
    theater: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6H5c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 10H5V8h14v8z"/></svg>',
    pip: '<svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>',
    full: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>'
  };

  const QUALITIES = [
    { id: "4320p240", label: "4320p240", badge: "8K", res: "7680×4320@240fps" },
    { id: "2160p240", label: "2160p240", badge: "4K", res: "3840×2160@240fps" },
    { id: "1440p120", label: "1440p120", badge: "HD", res: "2560×1440@120fps" },
    { id: "1080p60", label: "1080p60", badge: "HD", res: "1920×1080@60fps" },
    { id: "720p60", label: "720p60", badge: "HD", res: "1280×720@60fps" },
    { id: "480p", label: "480p", badge: "", res: "854×480@30fps" },
    { id: "360p", label: "360p", badge: "", res: "640×360@30fps" },
    { id: "auto", label: "Otomatik (8K 240fps)", badge: "8K", res: "7680×4320@240fps" }
  ];

  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("lahmacuntube_state_v2");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          currentUser: parsed.currentUser || null,
          users: parsed.users || [],
          roleOverrides: parsed.roleOverrides || {},
          verifiedOverrides: parsed.verifiedOverrides || {},
          bannedHandles: parsed.bannedHandles || {},
          blockedWords: parsed.blockedWords || [],
          localVideos: parsed.localVideos || [],
          deletedVideos: parsed.deletedVideos || {},
          shortOverrides: parsed.shortOverrides || {},
          videoEdits: parsed.videoEdits || {},
          localComments: parsed.localComments || [],
          commentEdits: parsed.commentEdits || {},
          deletedComments: parsed.deletedComments || {},
          pinnedByVideo: parsed.pinnedByVideo || {},
          heartedComments: parsed.heartedComments || {},
          videoReactions: parsed.videoReactions || {},
          commentReactions: parsed.commentReactions || {},
          subscriptions: parsed.subscriptions || {},
          history: parsed.history || [],
          resumeTimes: parsed.resumeTimes || {},
          preferredQuality: parsed.preferredQuality || "4320p240",
          volume: typeof parsed.volume === "number" ? parsed.volume : 1,
          muted: Boolean(parsed.muted)
        };
      }
    } catch {}
    return {
      currentUser: null,
      users: [],
      roleOverrides: {},
      verifiedOverrides: {},
      bannedHandles: {},
      blockedWords: [],
      localVideos: [],
      deletedVideos: {},
      shortOverrides: {},
      videoEdits: {},
      localComments: [],
      commentEdits: {},
      deletedComments: {},
      pinnedByVideo: {},
      heartedComments: {},
      videoReactions: {},
      commentReactions: {},
      subscriptions: {},
      history: [],
      resumeTimes: {},
      preferredQuality: "4320p240",
      volume: 1,
      muted: false
    };
  }

  let local = loadLocal();
  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(local)); } catch {}
  }

  function openIdb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("lahmacuntube_media", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("blobs");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function saveBlob(key, blob) {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("blobs", "readwrite");
      tx.objectStore("blobs").put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async function loadBlobUrl(key) {
    try {
      const db = await openIdb();
      return await new Promise((resolve) => {
        const req = db.transaction("blobs", "readonly").objectStore("blobs").get(key);
        req.onsuccess = () => resolve(req.result ? URL.createObjectURL(req.result) : null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  let cloud = { channels: [], videos: [], comments: [], communityPosts: [] };
  let guideCollapsed = false;
  let mobileGuideOpen = false;
  let theaterMode = false;
  let commentSort = "top";
  let openMenuId = null;
  let replyingToId = null;
  let editingCommentId = null;
  let openReplies = {};
  let deletingCommentId = null;
  let deletingVideoId = null;
  let editingVideoId = null;
  let shortsCommentsVideoId = null;
  let channelTab = "videos";
  let adminTab = "users";
  let adminSearch = "";
  let modalMode = null; // 'login' | 'signup' | 'upload' | null
  let uploadPresetShort = false;
  let uploadState = null; // { file, blobUrl, frames: [], selectedThumb, duration, width, height, progress, isShort, title, desc, visibility, quality }
  let mountedWatchVideoId = null;
  let lastPopLike = false;
  let toastTimer = null;
  const blobUrlCache = {};

  function flashTopProgress() {
    const bar = document.getElementById("yt-progress");
    if (!bar) return;
    bar.style.opacity = "1";
    bar.style.width = "72%";
    setTimeout(() => {
      bar.style.width = "100%";
      setTimeout(() => {
        bar.style.opacity = "0";
        setTimeout(() => { bar.style.width = "0%"; }, 220);
      }, 160);
    }, 140);
  }

  function showToast(msg) {
    const el = document.getElementById("lt-toast");
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = "none"; }, 3200);
  }

  function avatarColor(name) {
    const palette = ["#c2185b", "#7b1fa2", "#512da8", "#1976d2", "#00796b", "#388e3c", "#e64a19", "#5d4037"];
    let h = 0;
    const s = String(name || "U");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  function renderAvatar(name, url, size = 36) {
    if (url) {
      return '<img class="avatar" src="' + esc(url) + '" alt="' + esc(name) + '" style="width:' + size + 'px;height:' + size + 'px">';
    }
    const ch = String(name || "?").trim().charAt(0).toUpperCase() || "?";
    return '<span class="avatar" style="width:' + size + 'px;height:' + size + 'px;background:' + avatarColor(name) + ';font-size:' + Math.round(size * 0.45) + 'px">' + esc(ch) + '</span>';
  }

  function formatDuration(s) {
    if (!s || !Number.isFinite(s) || s <= 0) return "0:00";
    const tot = Math.floor(s);
    const h = Math.floor(tot / 3600);
    const m = Math.floor((tot % 3600) / 60);
    const sec = tot % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? h + ":" + pad(m) + ":" + pad(sec) : m + ":" + pad(sec);
  }

  function timeAgoTr(iso) {
    const diff = Math.max(0, Math.floor((Date.now() - Date.parse(iso || new Date().toISOString())) / 1000));
    if (diff < 60) return "az önce";
    const m = Math.floor(diff / 60);
    if (m < 60) return m + " dakika önce";
    const h = Math.floor(m / 60);
    if (h < 24) return h + " saat önce";
    const d = Math.floor(h / 24);
    if (d < 30) return d + " gün önce";
    const mo = Math.floor(d / 30);
    if (mo < 12) return mo + " ay önce";
    return Math.floor(mo / 12) + " yıl önce";
  }

  function isUserFounder(handle) {
    return String(handle || "").toLowerCase() === "gekdake";
  }

  function effectiveUserFlags(handle, baseAdmin, baseVerified) {
    const h = String(handle || "").toLowerCase();
    if (isUserFounder(h)) return { isFounder: true, isAdmin: true, verified: true, banned: false };
    const isAdmin = local.roleOverrides[h] !== undefined ? Boolean(local.roleOverrides[h]) : Boolean(baseAdmin);
    const verified = local.verifiedOverrides[h] !== undefined ? Boolean(local.verifiedOverrides[h]) : Boolean(baseVerified);
    const banned = Boolean(local.bannedHandles[h]);
    return { isFounder: false, isAdmin, verified, banned };
  }

  function syncCurrentUserPermissions() {
    if (!local.currentUser) return;
    const f = effectiveUserFlags(local.currentUser.handle, local.currentUser.isAdmin, local.currentUser.verified);
    if (f.banned) {
      local.currentUser = null;
      saveLocal();
      return;
    }
    local.currentUser.isAdmin = f.isAdmin;
    local.currentUser.verified = f.verified;
    local.currentUser.isFounder = f.isFounder;
  }

  function allChannels() {
    const byHandle = new Map();
    for (const c of cloud.channels || []) {
      const h = c.handle.toLowerCase();
      const f = effectiveUserFlags(h, c.isAdmin, c.verified);
      byHandle.set(h, { ...c, ...f });
    }
    for (const u of local.users || []) {
      const h = u.handle.toLowerCase();
      const f = effectiveUserFlags(h, u.isAdmin, u.verified);
      if (!byHandle.has(h)) {
        byHandle.set(h, {
          id: u.channelId,
          handle: u.handle,
          name: u.displayName,
          description: u.bio || "",
          avatarUrl: u.avatarUrl || null,
          bannerUrl: u.bannerUrl || null,
          ...f,
          subscriberCount: 0,
          videoCount: 0
        });
      } else {
        const cur = byHandle.get(h);
        if (u.avatarUrl) cur.avatarUrl = u.avatarUrl;
        if (u.bannerUrl) cur.bannerUrl = u.bannerUrl;
        Object.assign(cur, f);
      }
    }
    // Also include any handles referenced in roleOverrides/bannedHandles
    for (const h of new Set([...Object.keys(local.roleOverrides), ...Object.keys(local.verifiedOverrides), ...Object.keys(local.bannedHandles)])) {
      if (!byHandle.has(h)) {
        const f = effectiveUserFlags(h, false, false);
        byHandle.set(h, {
          id: "ch-" + h,
          handle: h,
          name: h,
          description: "",
          avatarUrl: null,
          bannerUrl: null,
          ...f,
          subscriberCount: 0,
          videoCount: 0
        });
      }
    }
    const list = [...byHandle.values()];
    for (const ch of list) {
      ch._subs = (ch.subscriberCount || 0) + (local.subscriptions[ch.id] ? 1 : 0);
    }
    return list;
  }

  function allVideos(includeBanned = false) {
    const chMap = new Map(allChannels().map((c) => [c.handle.toLowerCase(), c]));
    const map = new Map();
    for (const v of cloud.videos || []) map.set(v.id, { ...v });
    for (const v of local.localVideos || []) map.set(v.id, { ...v });
    const list = [];
    for (const v of map.values()) {
      if (local.deletedVideos[v.id]) continue;
      const ch = chMap.get(String(v.channelHandle || "").toLowerCase());
      if (!includeBanned && ch?.banned) continue;
      const edit = local.videoEdits[v.id];
      const item = {
        ...v,
        title: edit?.title ?? v.title,
        description: edit?.description ?? v.description,
        visibility: edit?.visibility ?? v.visibility ?? "public",
        thumbnailUrl: edit?.thumbnailUrl ?? v.thumbnailUrl,
        isShort: local.shortOverrides[v.id] !== undefined ? Boolean(local.shortOverrides[v.id]) : Boolean(v.isShort),
        channelVerified: ch ? ch.verified : Boolean(v.channelVerified),
        channelAvatarUrl: ch?.avatarUrl ?? v.channelAvatarUrl,
        qualityTag: v.qualityTag || "8K 240FPS"
      };
      const rx = local.videoReactions[item.id] || null;
      item._myReaction = rx;
      item._likes = Math.max(0, (item.likes || 0) + (rx === "like" ? 1 : 0));
      item._dislikes = Math.max(0, (item.dislikes || 0) + (rx === "dislike" ? 1 : 0));
      if (item.idbVideoKey && blobUrlCache[item.idbVideoKey]) {
        item.videoUrl = blobUrlCache[item.idbVideoKey];
      }
      list.push(item);
    }
    list.sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));
    return list;
  }

  function commentsForVideo(videoId) {
    const v = allVideos(true).find((x) => x.id === videoId);
    const chMap = new Map(allChannels().map((c) => [c.handle.toLowerCase(), c]));
    const map = new Map();
    for (const c of cloud.comments || []) {
      if (c.videoId === videoId) map.set(c.id, { ...c });
    }
    for (const c of local.localComments || []) {
      if (c.videoId === videoId) map.set(c.id, { ...c });
    }
    const out = [];
    const pinnedId = local.pinnedByVideo[videoId];
    for (const c of map.values()) {
      if (local.deletedComments[c.id]) continue;
      const authorH = String(c.author?.handle || "user").toLowerCase();
      const authorCh = chMap.get(authorH);
      if (authorCh?.banned) continue;
      const edit = local.commentEdits[c.id];
      const rx = local.commentReactions[c.id] || null;
      const liked = rx === "like";
      const disliked = rx === "dislike";
      const me = local.currentUser;
      const mine = Boolean(me && authorH === me.handle.toLowerCase());
      const byOwner = Boolean(v && authorH === String(v.channelHandle || "").toLowerCase());
      const pinned = pinnedId !== undefined ? pinnedId === c.id : Boolean(c.pinned);
      const hearted = local.heartedComments[c.id] !== undefined ? Boolean(local.heartedComments[c.id]) : Boolean(c.hearted);
      out.push({
        ...c,
        body: edit ? edit.body : c.body,
        editedAt: edit ? edit.editedAt : c.editedAt,
        liked,
        disliked,
        likes: Math.max(0, (c.likes || 0) + (liked ? 1 : 0)),
        mine,
        byOwner,
        pinned,
        hearted,
        author: {
          ...c.author,
          avatarUrl: authorCh?.avatarUrl ?? c.author?.avatarUrl ?? null,
          verified: authorCh ? authorCh.verified : Boolean(c.author?.verified)
        }
      });
    }
    for (const c of out) {
      if (!c.parentId) c.replyCount = out.filter((r) => r.parentId === c.id).length;
    }
    return out;
  }

  function allCommentsEverywhere() {
    const out = [];
    for (const v of allVideos(true)) {
      for (const c of commentsForVideo(v.id)) {
        out.push({ ...c, videoTitle: v.title });
      }
    }
    out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return out;
  }

  function currentRoute() {
    let p = location.pathname;
    if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length) || "/";
    const q = new URLSearchParams(location.search);
    if (q.get("p")) p = q.get("p");
    while (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
    return { path: p, query: q };
  }

  function isWatchRoute(path, query) {
    return path === "/watch" || (Boolean(query.get("v")) && !path.startsWith("/shorts"));
  }

  function isShortsRoute(path) {
    return path === "/shorts" || path.startsWith("/shorts/");
  }

  function canManageVideo(v) {
    const me = local.currentUser;
    if (!me || !v) return false;
    return Boolean(me.isAdmin || me.handle.toLowerCase() === String(v.channelHandle || "").toLowerCase());
  }

  function navigate(to) {
    openMenuId = null;
    mobileGuideOpen = false;
    shortsCommentsVideoId = null;
    flashTopProgress();
    const full = to.startsWith("/") ? BASE + to : BASE + "/" + to;
    history.pushState(null, "", full);
    mountedWatchVideoId = null;
    renderAll();
    window.scrollTo(0, 0);
  }

  function openUploadModal(asShort) {
    if (!local.currentUser) {
      modalMode = "login";
      renderModalSlot();
      return;
    }
    uploadPresetShort = Boolean(asShort);
    uploadState = null;
    modalMode = "upload";
    openMenuId = null;
    renderTopBarSlot();
    renderModalSlot();
  }

  // ---------------- Shell Slot Renderers (NEVER destroy active <video>!) ----------------

  function ensureShell() {
    const root = document.getElementById("app");
    if (!root || document.getElementById("topbar-slot")) return;
    root.innerHTML =
      '<div id="topbar-slot"></div>' +
      '<div class="app-shell">' +
        '<div id="guide-slot"></div>' +
        '<main class="main-area" id="main-slot"></main>' +
      '</div>' +
      '<div id="modal-slot"></div>';
  }

  function renderTopBarSlot() {
    ensureShell();
    const slot = document.getElementById("topbar-slot");
    if (!slot) return;
    syncCurrentUserPermissions();
    const { query } = currentRoute();
    const me = local.currentUser;

    slot.innerHTML =
      '<header class="topbar">' +
        '<div class="topbar-left">' +
          '<button class="icon-btn" id="btn-guide" aria-label="Menü">' + ICONS.menu + '</button>' +
          '<a class="logo-link" href="' + (BASE || "/") + '" data-nav="/">' +
            '<img src="' + BASE + '/lahmacun.png" alt="">' +
            '<span class="logo-word">LahmacunTube</span>' +
          '</a>' +
        '</div>' +
        '<div class="search-wrap">' +
          '<form class="search-form" id="search-form">' +
            '<input class="search-input" id="search-q" placeholder="Ara" value="' + esc(query.get("search_query") || "") + '">' +
            '<button class="search-submit" type="submit" aria-label="Ara">' + ICONS.search + '</button>' +
          '</form>' +
        '</div>' +
        '<div class="topbar-right">' +
          '<div class="menu-wrap">' +
            '<button class="icon-btn" title="Oluştur" data-toggle-menu="create-menu">' + ICONS.upload + '</button>' +
            (openMenuId === "create-menu"
              ? '<div class="dropdown">' +
                  '<button class="drop-item" data-up-mode="video">' + ICONS.upload + '<span>Video yükle</span></button>' +
                  '<button class="drop-item" data-up-mode="short"><span style="color:#ff0000;display:inline-flex">' + SHORTS_OUTLINE + '</span><span>Shorts yükle</span></button>' +
                '</div>'
              : '') +
          '</div>' +
          '<button class="icon-btn" title="Görünümü değiştir (Koyu / Açık)" id="btn-theme">' + ICONS.theme + '</button>' +
          (me
            ? '<div class="menu-wrap">' +
                '<button class="icon-btn" style="padding:0" data-toggle-menu="user-menu">' + renderAvatar(me.displayName, me.avatarUrl, 32) + '</button>' +
                (openMenuId === "user-menu"
                  ? '<div class="dropdown">' +
                      '<div style="padding:10px 16px;border-bottom:1px solid var(--divider)">' +
                        '<div style="font-weight:500;display:flex;align-items:center;gap:4px">' +
                          esc(me.displayName) +
                          (me.verified ? '<span class="vbadge">' + ICONS.verified + '</span>' : '') +
                        '</div>' +
                        '<div style="font-size:12px;color:var(--text-2)">@' + esc(me.handle) + (me.isFounder ? ' · Kurucu' : me.isAdmin ? ' · Yönetici' : '') + '</div>' +
                      '</div>' +
                      '<button class="drop-item" data-nav="/@' + esc(me.handle) + '">Kanalınız</button>' +
                      '<button class="drop-item" data-nav="/studio">LahmacunTube Stüdyo</button>' +
                      (me.isAdmin ? '<button class="drop-item" data-nav="/admin" style="color:var(--mark);font-weight:500">' + ICONS.shield + '<span>Yönetici Paneli</span></button>' : '') +
                      '<button class="drop-item" data-up-mode="video">Video yükle</button>' +
                      '<button class="drop-item" data-up-mode="short">Shorts yükle</button>' +
                      '<button class="drop-item" id="btn-logout">Çıkış yap</button>' +
                    '</div>'
                  : '') +
              '</div>'
            : '<button class="signin-btn" data-open-modal="login">' + ICONS.user + ' <span>Giriş yap</span></button>'
          ) +
        '</div>' +
      '</header>';

    bindCommonEvents(slot);
    slot.querySelector("#btn-guide")?.addEventListener("click", () => {
      if (window.innerWidth <= 1024) mobileGuideOpen = !mobileGuideOpen;
      else guideCollapsed = !guideCollapsed;
      renderGuideSlot();
    });
    slot.querySelector("#btn-theme")?.addEventListener("click", () => {
      const dark = document.documentElement.classList.toggle("dark");
      try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
    });
    slot.querySelector("#search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = slot.querySelector("#search-q")?.value.trim() || "";
      navigate(q ? "/results?search_query=" + encodeURIComponent(q) : "/");
    });
    slot.querySelector("#btn-logout")?.addEventListener("click", () => {
      local.currentUser = null;
      openMenuId = null;
      saveLocal();
      showToast("Çıkış yapıldı");
      refreshUIWithoutPlayerReset();
    });
  }

  function renderGuideSlot() {
    ensureShell();
    const slot = document.getElementById("guide-slot");
    if (!slot) return;
    const { path, query } = currentRoute();
    const me = local.currentUser;
    const isShorts = path.startsWith("/shorts");
    const subsChannels = allChannels().filter((c) => local.subscriptions[c.id]);

    slot.innerHTML =
      '<nav class="guide' + (guideCollapsed ? ' collapsed' : '') + (mobileGuideOpen ? ' mobile-open' : '') + '">' +
        '<div class="guide-sec">' +
          '<button class="guide-item' + (path === "/" && !query.get("v") ? ' active' : '') + '" data-nav="/">' + ICONS.home + '<span>Ana Sayfa</span></button>' +
          '<button class="guide-item' + (isShorts ? ' active' : '') + '" data-nav="/shorts">' + (isShorts ? SHORTS_ACTIVE : SHORTS_OUTLINE) + '<span>Shorts</span></button>' +
          '<button class="guide-item' + (path === "/trending" ? ' active' : '') + '" data-nav="/trending">' + ICONS.trending + '<span>Trendler</span></button>' +
          '<button class="guide-item' + (path === "/subscriptions" ? ' active' : '') + '" data-nav="/subscriptions">' + ICONS.subs + '<span>Abonelikler</span></button>' +
        '</div>' +
        '<div class="guide-sec">' +
          '<button class="guide-item' + (path === "/history" ? ' active' : '') + '" data-nav="/history">' + ICONS.history + '<span>Geçmiş</span></button>' +
          '<button class="guide-item' + (path === "/studio" ? ' active' : '') + '" data-nav="/studio">' + ICONS.studio + '<span>Stüdyo</span></button>' +
          (me?.isAdmin ? '<button class="guide-item' + (path === "/admin" ? ' active' : '') + '" data-nav="/admin">' + ICONS.shield + '<span>Yönetim</span></button>' : '') +
        '</div>' +
        '<div class="guide-sec guide-subs">' +
          '<div class="guide-title">Abonelikler</div>' +
          (subsChannels.length > 0
            ? subsChannels.map((c) =>
                '<button class="guide-item" data-nav="/@' + esc(c.handle) + '">' +
                  renderAvatar(c.name, c.avatarUrl, 24) +
                  '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.name) + (c.verified ? ' ✓' : '') + '</span>' +
                '</button>'
              ).join("")
            : '<div style="padding:4px 24px;font-size:13px;color:var(--text-2)">Abone olduğunuz kanallar burada görünür.</div>'
          ) +
        '</div>' +
      '</nav>';

    bindCommonEvents(slot);
  }

  function renderVideoCard(v, idx = 0) {
    const dur = formatDuration(v.durationS);
    const thumb = v.thumbnailUrl || (BASE + "/lahmacun.png");
    const canEdit = canManageVideo(v);
    const cardMenuId = "vcard-menu-" + v.id;
    const navTarget = v.isShort ? "/shorts?v=" + encodeURIComponent(v.id) : "/watch?v=" + encodeURIComponent(v.id);

    return (
      '<article class="vcard" style="animation-delay:' + Math.min(idx * 30, 240) + 'ms" data-vcard="' + esc(v.id) + '" data-vurl="' + esc(v.videoUrl) + '" data-nav="' + esc(navTarget) + '">' +
        '<div class="vthumb-wrap">' +
          '<img src="' + esc(thumb) + '" alt="' + esc(v.title) + '" loading="lazy">' +
          (v.isShort
            ? '<span class="vduration" style="background:#cc0000">SHORTS</span>'
            : (v.durationS ? '<span class="vduration">' + esc(dur) + '</span>' : '')
          ) +
        '</div>' +
        '<div class="vmeta">' +
          '<div data-nav="/@' + esc(v.channelHandle) + '">' + renderAvatar(v.channelName, v.channelAvatarUrl, 36) + '</div>' +
          '<div style="min-width:0;flex:1">' +
            '<h3 class="vtitle">' + esc(v.title) + '</h3>' +
            '<div class="vsub">' +
              '<span data-nav="/@' + esc(v.channelHandle) + '">' + esc(v.channelName) +
                (v.channelVerified ? '<span class="vbadge" title="Doğrulanmış">' + ICONS.verified + '</span>' : '') +
              '</span><br>' +
              esc((v.views || 0).toLocaleString("tr-TR")) + ' görüntüleme · ' + esc(timeAgoTr(v.publishedAt)) +
            '</div>' +
            '<div><span class="vqbadge">' + esc(v.qualityTag || "8K 240FPS") + '</span></div>' +
          '</div>' +
          '<div class="menu-wrap" onclick="event.stopPropagation()">' +
            '<button class="icon-btn" style="width:32px;height:32px" data-toggle-menu="' + esc(cardMenuId) + '" aria-label="Seçenekler">' + ICONS.more + '</button>' +
            (openMenuId === cardMenuId
              ? '<div class="dropdown">' +
                  '<button class="drop-item" data-share-vid="' + esc(v.id) + '">Bağlantıyı kopyala</button>' +
                  (canEdit ? '<button class="drop-item" data-edit-vid="' + esc(v.id) + '">Videoyu düzenle</button>' : '') +
                  (canEdit ? '<button class="drop-item" data-ask-del-vid="' + esc(v.id) + '" style="color:var(--red)">Videoyu sil</button>' : '') +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderEmpty(title, hint, actionHtml = "") {
    return (
      '<div class="empty-state">' +
        '<img src="' + BASE + '/astronaut-empty.png" alt="">' +
        '<h2>' + esc(title) + '</h2>' +
        '<p>' + esc(hint) + '</p>' +
        (actionHtml ? '<div style="margin-top:18px">' + actionHtml + '</div>' : '') +
      '</div>'
    );
  }

  // ---------------- Pro Custom 8K 240FPS Player (Mounted ONCE per Video!) ----------------

  function mountProPlayer(host, v) {
    let playerMenu = null; // null | 'main' | 'quality' | 'speed'
    let showNerds = false;
    let currentRate = 1;
    let selectedQ = QUALITIES.find((q) => q.id === local.preferredQuality) || QUALITIES[0];
    let idleTimer = null;
    let scrubbing = false;
    let renderedFrames = 0;

    host.innerHTML =
      '<div class="ytp-shell' + (selectedQ.id === "4320p240" || selectedQ.id === "auto" ? ' ultra-8k' : '') + '" id="ytp-box">' +
        '<video id="ytp-video" playsinline preload="metadata" poster="' + esc(v.thumbnailUrl || "") + '">' +
          '<source src="' + esc(v.videoUrl) + '" type="video/mp4">' +
        '</video>' +
        '<div id="ytp-spinner" class="ytp-spinner" style="display:none"></div>' +
        '<div id="ytp-hold2x-host"></div>' +
        '<div id="ytp-bezel-host"></div>' +
        '<div id="ytp-note-host"></div>' +
        '<div id="ytp-nerds" class="ytp-nerds" style="display:none"></div>' +
        '<div id="ytp-menu-host"></div>' +
        '<div class="ytp-chrome" id="ytp-chrome">' +
          '<div class="ytp-progress-area" id="ytp-bar">' +
            '<div class="ytp-hover-time" id="ytp-hover-time">0:00</div>' +
            '<div class="ytp-track">' +
              '<div class="ytp-buf" id="ytp-buf" style="width:0%"></div>' +
              '<div class="ytp-hov" id="ytp-hov" style="width:0%"></div>' +
              '<div class="ytp-play-bar" id="ytp-play-bar" style="width:0%"></div>' +
              '<div class="ytp-scrubber" id="ytp-scrubber" style="left:0%"></div>' +
            '</div>' +
          '</div>' +
          '<div class="ytp-controls">' +
            '<button class="ytp-btn" id="ytp-play" title="Oynat / Duraklat (k)">' + ICONS.play + '</button>' +
            '<div class="ytp-vol-box">' +
              '<button class="ytp-btn" id="ytp-mute" title="Sesi kapat / aç (m)">' + ICONS.volUp + '</button>' +
              '<div class="ytp-vol-slider-wrap">' +
                '<input type="range" min="0" max="1" step="0.02" value="' + local.volume + '" class="ytp-vol-range" id="ytp-vol">' +
              '</div>' +
            '</div>' +
            '<span class="ytp-time" id="ytp-time">0:00 / ' + esc(formatDuration(v.durationS)) + '</span>' +
            '<div class="ytp-right">' +
              '<button class="ytp-btn" id="ytp-gear" title="Ayarlar (8K 240fps)">' +
                '<span id="ytp-gear-ico" style="display:inline-flex;transition:transform 200ms ease">' + ICONS.gear + '</span>' +
                '<span class="ytp-qtag" id="ytp-qtag">' + esc(selectedQ.badge || "HD") + '</span>' +
              '</button>' +
              '<button class="ytp-btn" id="ytp-theater" title="Sinema modu (t)">' + ICONS.theater + '</button>' +
              '<button class="ytp-btn" id="ytp-pip" title="Mini oynatıcı (i)">' + ICONS.pip + '</button>' +
              '<button class="ytp-btn" id="ytp-full" title="Tam ekran (f)">' + ICONS.full + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const box = host.querySelector("#ytp-box");
    const vid = host.querySelector("#ytp-video");
    const playBtn = host.querySelector("#ytp-play");
    const muteBtn = host.querySelector("#ytp-mute");
    const volRange = host.querySelector("#ytp-vol");
    const timeEl = host.querySelector("#ytp-time");
    const bufEl = host.querySelector("#ytp-buf");
    const hovEl = host.querySelector("#ytp-hov");
    const playBar = host.querySelector("#ytp-play-bar");
    const scrubber = host.querySelector("#ytp-scrubber");
    const hoverTime = host.querySelector("#ytp-hover-time");
    const bar = host.querySelector("#ytp-bar");
    const chrome = host.querySelector("#ytp-chrome");
    const spinner = host.querySelector("#ytp-spinner");
    const hold2xHost = host.querySelector("#ytp-hold2x-host");
    const bezelHost = host.querySelector("#ytp-bezel-host");
    const noteHost = host.querySelector("#ytp-note-host");
    const menuHost = host.querySelector("#ytp-menu-host");
    const nerdsEl = host.querySelector("#ytp-nerds");
    const qTag = host.querySelector("#ytp-qtag");
    const gearIco = host.querySelector("#ytp-gear-ico");

    vid.volume = local.volume;
    vid.muted = local.muted;

    function popBezel(svg) {
      bezelHost.innerHTML = '<div class="ytp-bezel">' + svg + '</div>';
    }
    function flashNote(txt) {
      noteHost.innerHTML = '<div class="ytp-note">' + esc(txt) + '</div>';
      clearTimeout(noteHost._t);
      noteHost._t = setTimeout(() => { noteHost.innerHTML = ""; }, 1300);
    }
    function wakeChrome() {
      chrome.classList.remove("hidden");
      box.classList.remove("hide-cursor");
      clearTimeout(idleTimer);
      if (!vid.paused && !playerMenu) {
        idleTimer = setTimeout(() => {
          chrome.classList.add("hidden");
          box.classList.add("hide-cursor");
        }, 2600);
      }
    }

    function updateVolIcons() {
      muteBtn.innerHTML = (vid.muted || vid.volume === 0) ? ICONS.volOff : ICONS.volUp;
      volRange.value = vid.muted ? 0 : vid.volume;
    }
    updateVolIcons();

    function updateNerds() {
      if (!showNerds) return;
      const bufEnd = vid.buffered.length ? vid.buffered.end(vid.buffered.length - 1) : 0;
      const ahead = Math.max(0, bufEnd - vid.currentTime).toFixed(1);
      nerdsEl.innerHTML =
        '<div><b>Video ID:</b> ' + esc(v.id.slice(0, 12)) + '</div>' +
        '<div><b>Aktif Mod:</b> ' + esc(selectedQ.res) + ' (Ultra Yüksek Kare Hızı)</div>' +
        '<div><b>Kaynak Boyut:</b> ' + (vid.videoWidth || 1920) + '×' + (vid.videoHeight || 1080) + '</div>' +
        '<div><b>İşlenen Kare:</b> ' + renderedFrames + ' (0 düşen kare)</div>' +
        '<div><b>Önbellek Sağlığı:</b> ' + ahead + ' sn</div>';
    }

    if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
      const tickFrame = () => {
        renderedFrames++;
        if (document.body.contains(vid)) vid.requestVideoFrameCallback(tickFrame);
      };
      vid.requestVideoFrameCallback(tickFrame);
    }

    function renderPlayerMenu() {
      gearIco.style.transform = playerMenu ? "rotate(30deg)" : "rotate(0deg)";
      if (!playerMenu) { menuHost.innerHTML = ""; return; }
      if (playerMenu === "main") {
        menuHost.innerHTML =
          '<div class="ytp-menu" onclick="event.stopPropagation()">' +
            '<button class="ytp-mrow" data-pm="quality"><span>Kalite</span><span style="color:#aaa">' + esc(selectedQ.label) + ' ▸</span></button>' +
            '<button class="ytp-mrow" data-pm="speed"><span>Çalma hızı</span><span style="color:#aaa">' + (currentRate === 1 ? "Normal" : currentRate + "x") + ' ▸</span></button>' +
            '<button class="ytp-mrow" data-pm="nerds"><span>Meraklısı için istatistikler</span><span style="color:#aaa">' + (showNerds ? "Açık" : "Kapalı") + '</span></button>' +
          '</div>';
      } else if (playerMenu === "quality") {
        menuHost.innerHTML =
          '<div class="ytp-menu" onclick="event.stopPropagation()">' +
            '<button class="ytp-mhead" data-pm="main">◂ Kalite</button>' +
            QUALITIES.map((q) =>
              '<button class="ytp-mrow" data-pick-q="' + q.id + '">' +
                '<span>' + (selectedQ.id === q.id ? '✓ ' : '   ') + esc(q.label) +
                  (q.badge ? ' <sup style="color:#ff0000;font-weight:700">' + q.badge + '</sup>' : '') +
                '</span>' +
              '</button>'
            ).join("") +
          '</div>';
      } else if (playerMenu === "speed") {
        menuHost.innerHTML =
          '<div class="ytp-menu" onclick="event.stopPropagation()">' +
            '<button class="ytp-mhead" data-pm="main">◂ Çalma hızı</button>' +
            SPEEDS.map((s) =>
              '<button class="ytp-mrow" data-pick-s="' + s + '">' +
                '<span>' + (currentRate === s ? '✓ ' : '   ') + (s === 1 ? "Normal" : s + "x") + '</span>' +
              '</button>'
            ).join("") +
          '</div>';
      }

      menuHost.querySelectorAll("[data-pm]").forEach((b) => {
        b.addEventListener("click", () => {
          const m = b.getAttribute("data-pm");
          if (m === "nerds") {
            showNerds = !showNerds;
            nerdsEl.style.display = showNerds ? "block" : "none";
            updateNerds();
            playerMenu = null;
          } else {
            playerMenu = m;
          }
          renderPlayerMenu();
        });
      });
      menuHost.querySelectorAll("[data-pick-q]").forEach((b) => {
        b.addEventListener("click", () => {
          const id = b.getAttribute("data-pick-q");
          selectedQ = QUALITIES.find((x) => x.id === id) || QUALITIES[0];
          local.preferredQuality = selectedQ.id;
          saveLocal();
          qTag.textContent = selectedQ.badge || "";
          qTag.style.display = selectedQ.badge ? "inline-block" : "none";
          box.classList.toggle("ultra-8k", selectedQ.id === "4320p240" || selectedQ.id === "auto");
          playerMenu = null;
          renderPlayerMenu();
          flashNote("Kalite: " + selectedQ.label);
          updateNerds();
        });
      });
      menuHost.querySelectorAll("[data-pick-s]").forEach((b) => {
        b.addEventListener("click", () => {
          currentRate = Number(b.getAttribute("data-pick-s")) || 1;
          vid.playbackRate = currentRate;
          playerMenu = null;
          renderPlayerMenu();
          flashNote("Hız: " + (currentRate === 1 ? "Normal" : currentRate + "x"));
        });
      });
    }

    function togglePlay() {
      if (vid.paused || vid.ended) {
        vid.play().catch(() => {});
        popBezel(ICONS.play);
      } else {
        vid.pause();
        popBezel(ICONS.pause);
      }
    }

    vid.addEventListener("loadedmetadata", () => {
      const savedPos = local.resumeTimes[v.id];
      if (savedPos && savedPos > 5 && savedPos < (vid.duration || 0) * 0.92) {
        vid.currentTime = savedPos;
      }
      timeEl.textContent = formatDuration(vid.currentTime) + " / " + formatDuration(vid.duration || v.durationS);
      vid.play().catch(() => {});
    }, { once: true });

    vid.addEventListener("play", () => { playBtn.innerHTML = ICONS.pause; spinner.style.display = "none"; wakeChrome(); });
    vid.addEventListener("pause", () => { playBtn.innerHTML = ICONS.play; wakeChrome(); });
    vid.addEventListener("ended", () => { playBtn.innerHTML = ICONS.replay; local.resumeTimes[v.id] = 0; saveLocal(); wakeChrome(); });
    vid.addEventListener("waiting", () => { spinner.style.display = "block"; });
    vid.addEventListener("playing", () => { spinner.style.display = "none"; });
    vid.addEventListener("canplay", () => { spinner.style.display = "none"; });

    let lastResumeSave = 0;
    vid.addEventListener("timeupdate", () => {
      const dur = vid.duration || v.durationS || 0;
      const pct = dur > 0 ? Math.min(100, (vid.currentTime / dur) * 100) : 0;
      playBar.style.width = pct + "%";
      scrubber.style.left = pct + "%";
      timeEl.textContent = formatDuration(vid.currentTime) + " / " + formatDuration(dur);
      if (Math.abs(vid.currentTime - lastResumeSave) >= 4) {
        lastResumeSave = vid.currentTime;
        local.resumeTimes[v.id] = vid.currentTime;
        saveLocal();
      }
      updateNerds();
    });

    vid.addEventListener("progress", () => {
      const dur = vid.duration || v.durationS || 0;
      if (dur > 0 && vid.buffered.length) {
        const end = vid.buffered.end(vid.buffered.length - 1);
        bufEl.style.width = Math.min(100, (end / dur) * 100) + "%";
      }
    });

    let holdTimer = null;
    let holding2x = false;
    let suppressClick = false;

    function startHold2x() {
      if (holding2x) return;
      holding2x = true;
      vid.playbackRate = 2;
      if (vid.paused && !vid.ended) vid.play().catch(() => {});
      hold2xHost.innerHTML = '<div class="ytp-hold-2x"><span>2x hızda</span><span class="ff-arrows">▸▸</span></div>';
    }

    function stopHold2x() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (holding2x) {
        holding2x = false;
        vid.playbackRate = currentRate;
        hold2xHost.innerHTML = "";
      }
    }

    host._startHold2x = startHold2x;
    host._stopHold2x = stopHold2x;
    host._isHolding2x = () => holding2x;

    vid.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || playerMenu) return;
      suppressClick = false;
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        holdTimer = null;
        suppressClick = true;
        startHold2x();
      }, 220);
    });
    vid.addEventListener("pointerup", stopHold2x);
    vid.addEventListener("pointercancel", () => { suppressClick = false; stopHold2x(); });
    vid.addEventListener("pointerleave", () => { suppressClick = false; stopHold2x(); });
    vid.addEventListener("contextmenu", (e) => { if (holding2x || holdTimer) e.preventDefault(); });
    window.addEventListener("blur", () => { suppressClick = false; stopHold2x(); });

    vid.addEventListener("click", () => {
      if (suppressClick) { suppressClick = false; return; }
      if (playerMenu) { playerMenu = null; renderPlayerMenu(); return; }
      togglePlay();
    });
    vid.addEventListener("dblclick", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else box.requestFullscreen?.().catch(() => {});
    });

    box.addEventListener("mousemove", wakeChrome);
    playBtn.addEventListener("click", togglePlay);
    muteBtn.addEventListener("click", () => {
      vid.muted = !vid.muted;
      local.muted = vid.muted;
      saveLocal();
      updateVolIcons();
    });
    volRange.addEventListener("input", () => {
      vid.volume = Number(volRange.value);
      vid.muted = vid.volume === 0;
      local.volume = vid.volume;
      local.muted = vid.muted;
      saveLocal();
      updateVolIcons();
    });

    function seekFromClientX(clientX) {
      const rect = bar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const dur = vid.duration || v.durationS || 0;
      if (dur > 0) vid.currentTime = ratio * dur;
    }
    bar.addEventListener("mousemove", (e) => {
      const rect = bar.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const dur = vid.duration || v.durationS || 0;
      hovEl.style.width = (ratio * 100) + "%";
      hoverTime.style.display = "block";
      hoverTime.style.left = Math.min(rect.width - 28, Math.max(28, e.clientX - rect.left)) + "px";
      hoverTime.textContent = formatDuration(ratio * dur);
      if (scrubbing) seekFromClientX(e.clientX);
    });
    bar.addEventListener("mouseleave", () => {
      hovEl.style.width = "0%";
      hoverTime.style.display = "none";
    });
    bar.addEventListener("mousedown", (e) => {
      scrubbing = true;
      seekFromClientX(e.clientX);
      const up = () => { scrubbing = false; window.removeEventListener("mouseup", up); };
      window.addEventListener("mouseup", up);
    });

    host.querySelector("#ytp-gear").addEventListener("click", (e) => {
      e.stopPropagation();
      playerMenu = playerMenu ? null : "main";
      renderPlayerMenu();
    });
    host.querySelector("#ytp-theater").addEventListener("click", () => {
      theaterMode = !theaterMode;
      const wrap = document.getElementById("watch-outer");
      if (wrap) wrap.classList.toggle("theater", theaterMode);
    });
    host.querySelector("#ytp-pip").addEventListener("click", () => {
      if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
      else vid.requestPictureInPicture?.().catch(() => {});
    });
    host.querySelector("#ytp-full").addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else box.requestFullscreen?.().catch(() => {});
    });
  }

  // ---------------- Watch Panels (Updates Likes & Comments WITHOUT resetting Player!) ----------------

  function renderCommentItem(c, v, isReply) {
    const me = local.currentUser;
    const owner = canManageVideo(v);
    const canDelete = Boolean(me && (c.mine || owner || me.isAdmin));
    const replies = !isReply ? commentsForVideo(v.id).filter((r) => r.parentId === c.id).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)) : [];
    const repliesShown = Boolean(openReplies[c.id]);

    let menuHtml = "";
    if (me) {
      const mId = "cmenu-" + c.id;
      menuHtml =
        '<div class="menu-wrap">' +
          '<button class="icon-btn" style="width:32px;height:32px" data-toggle-menu="' + esc(mId) + '" aria-label="Yorum işlemleri">' + ICONS.more + '</button>' +
          (openMenuId === mId
            ? '<div class="dropdown">' +
                (owner && !isReply ? '<button class="drop-item" data-c-pin="' + esc(c.id) + '">' + (c.pinned ? "Sabitlemeyi kaldır" : "Sabitle") + '</button>' : '') +
                (owner ? '<button class="drop-item" data-c-heart="' + esc(c.id) + '">' + (c.hearted ? "Kalbi kaldır" : "Kalp bırak") + '</button>' : '') +
                (c.mine ? '<button class="drop-item" data-c-edit="' + esc(c.id) + '">Düzenle</button>' : '') +
                (canDelete ? '<button class="drop-item" data-c-del="' + esc(c.id) + '" style="color:var(--red)">Sil</button>' : '') +
                (!c.mine ? '<button class="drop-item" data-c-report="' + esc(c.id) + '">Bildir</button>' : '') +
              '</div>'
            : '') +
        '</div>';
    }

    return (
      '<div class="citem' + (isReply ? ' reply' : '') + '" data-cid="' + esc(c.id) + '">' +
        '<div data-nav="/@' + esc(c.author.handle) + '" style="cursor:pointer">' +
          renderAvatar(c.author.name, c.author.avatarUrl, isReply ? 24 : 40) +
        '</div>' +
        '<div class="cmain">' +
          (c.pinned ? '<div class="cpinned">' + ICONS.pin + ' <span>' + esc(v.channelName) + ' tarafından sabitlendi</span></div>' : '') +
          '<div class="chead">' +
            '<div>' +
              '<a href="' + BASE + '/@' + esc(c.author.handle) + '" data-nav="/@' + esc(c.author.handle) + '" class="cauthor' + (c.byOwner ? ' owner' : '') + '">' +
                esc(c.author.name) +
                (c.author.verified ? '<span class="vbadge">' + ICONS.verified + '</span>' : '') +
              '</a>' +
              '<span class="ctime">' + esc(timeAgoTr(c.createdAt)) + (c.editedAt ? ' (düzenlendi)' : '') + '</span>' +
            '</div>' +
            menuHtml +
          '</div>' +
          (editingCommentId === c.id
            ? '<div style="margin-top:8px">' +
                '<textarea id="edit-box-' + esc(c.id) + '" class="cbox-input" rows="2">' + esc(c.body) + '</textarea>' +
                '<div class="cbox-actions">' +
                  '<button class="btn-text" data-c-edit-cancel>İptal</button>' +
                  '<button class="btn-blue" data-c-edit-save="' + esc(c.id) + '">Kaydet</button>' +
                '</div>' +
              '</div>'
            : '<div class="cbody">' + esc(c.body) + '</div>' +
              '<div class="cbar">' +
                '<button class="cbtn' + (c.liked ? ' on' : '') + '" data-c-like="' + esc(c.id) + '" aria-label="Beğen">' +
                  ICONS.thumbUp + '<span>' + (c.likes > 0 ? c.likes.toLocaleString("tr-TR") : '') + '</span>' +
                '</button>' +
                '<button class="cbtn' + (c.disliked ? ' on' : '') + '" data-c-dislike="' + esc(c.id) + '" aria-label="Beğenme">' +
                  ICONS.thumbDown +
                '</button>' +
                '<button class="cbtn" style="text-transform:uppercase" data-c-reply="' + esc(c.id) + '">Yanıtla</button>' +
                (c.hearted
                  ? '<button class="cheart" title="' + esc(v.channelName) + ' tarafından kalp bırakıldı"' + (owner ? ' data-c-heart="' + esc(c.id) + '"' : '') + '>' +
                      renderAvatar(v.channelName, v.channelAvatarUrl, 18) +
                      '<span class="cheart-dot">❤</span>' +
                    '</button>'
                  : '') +
              '</div>'
          ) +
          (replyingToId === c.id
            ? '<div class="cbox" style="margin-top:10px">' +
                renderAvatar(me ? me.displayName : "?", me ? me.avatarUrl : null, 24) +
                '<div class="cbox-main">' +
                  '<textarea id="reply-input-' + esc(c.id) + '" class="cbox-input" rows="1" placeholder="Herkese açık yanıt ekle...">' +
                    (isReply ? '@' + esc(c.author.handle) + ' ' : '') +
                  '</textarea>' +
                  '<div class="cbox-actions">' +
                    '<button class="btn-text" data-c-reply-cancel>İptal</button>' +
                    '<button class="btn-blue" data-c-reply-send="' + esc(isReply ? c.parentId : c.id) + '" data-vid="' + esc(v.id) + '">Yanıtla</button>' +
                  '</div>' +
                '</div>' +
              '</div>'
            : '') +
          (!isReply && replies.length > 0
            ? '<div>' +
                '<button class="creplies-toggle" data-toggle-replies="' + esc(c.id) + '">' +
                  (repliesShown
                    ? (replies.length === 1 ? '▲ Yanıtı gizle' : '▲ ' + replies.length + ' yanıtı gizle')
                    : (replies.length === 1 ? '▼ Yanıtı görüntüle' : '▼ ' + replies.length + ' yanıtı görüntüle')) +
                '</button>' +
                (repliesShown
                  ? '<div class="creplies-wrap">' + replies.map((r) => renderCommentItem(r, v, true)).join("") + '</div>'
                  : '') +
              '</div>'
            : '') +
        '</div>' +
      '</div>'
    );
  }

  function renderCommentsBlockHtml(v) {
    const me = local.currentUser;
    const allC = commentsForVideo(v.id);
    const tops = allC.filter((c) => !c.parentId);
    tops.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (commentSort === "newest") return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return (b.likes - a.likes) || (Date.parse(b.createdAt) - Date.parse(a.createdAt));
    });

    return (
      '<section class="comments-sec">' +
        '<div class="comments-head">' +
          '<h2 class="comments-count">' + esc(allC.length.toLocaleString("tr-TR")) + ' Yorum</h2>' +
          '<div class="menu-wrap">' +
            '<button class="btn-text" data-toggle-menu="sort-menu">☰ Sırala</button>' +
            (openMenuId === "sort-menu"
              ? '<div class="dropdown">' +
                  '<button class="drop-item" data-c-sort="top">En popüler yorumlar</button>' +
                  '<button class="drop-item" data-c-sort="newest">En yeniler önce</button>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +
        (me
          ? '<div class="cbox">' +
              renderAvatar(me.displayName, me.avatarUrl, 40) +
              '<div class="cbox-main">' +
                '<textarea id="new-comment-input" class="cbox-input" rows="1" placeholder="Herkese açık yorum ekle..."></textarea>' +
                '<div class="cbox-actions">' +
                  '<button class="btn-text" data-c-clear>İptal</button>' +
                  '<button class="btn-blue" data-c-post="' + esc(v.id) + '">Yorum yap</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          : '<div class="cbox" style="align-items:center">' +
              renderAvatar("?", null, 40) +
              '<button class="cbox-input" style="text-align:left;cursor:pointer;color:var(--text-2)" data-open-modal="login">Herkese açık yorum ekle...</button>' +
              '<button class="signin-btn" data-open-modal="login">Giriş yap</button>' +
            '</div>'
        ) +
        '<div>' +
          (tops.length > 0
            ? tops.map((c) => renderCommentItem(c, v, false)).join("")
            : '<p style="color:var(--text-2);font-size:14px">Henüz yorum yok. İlk yorumu sen yaz.</p>'
          ) +
        '</div>' +
      '</section>'
    );
  }

  function refreshWatchPanels(videoId) {
    const list = allVideos();
    const v = list.find((x) => x.id === videoId);
    const infoHost = document.getElementById("watch-info-host");
    const sideHost = document.getElementById("watch-side-host");
    if (!v || !infoHost || !sideHost) return;

    // Preserve any partially typed comment draft across panel re-renders!
    const draftComment = document.getElementById("new-comment-input")?.value ?? "";

    const ch = allChannels().find((c) => c.handle.toLowerCase() === v.channelHandle.toLowerCase()) || {
      id: v.channelId,
      handle: v.channelHandle,
      name: v.channelName,
      avatarUrl: v.channelAvatarUrl,
      verified: v.channelVerified,
      _subs: 0
    };
    const isSub = Boolean(local.subscriptions[ch.id]);
    const canManage = canManageVideo(v);
    const totalReactions = v._likes + v._dislikes;
    const ratio = canManage && totalReactions > 0 ? Math.round((v._likes / totalReactions) * 100) : null;
    const upNext = list.filter((x) => x.id !== v.id).slice(0, 14);

    infoHost.innerHTML =
      '<h1 class="watch-title">' + esc(v.title) + '</h1>' +
      '<div class="watch-bar">' +
        '<div class="watch-views">' +
          esc(((v.views || 0) + 1).toLocaleString("tr-TR")) + ' görüntüleme · ' + esc(timeAgoTr(v.publishedAt)) +
          ' · <span class="vqbadge">8K 240FPS</span>' +
        '</div>' +
        '<div class="watch-actions">' +
          '<div class="like-group">' +
            '<button class="act-btn' + (v._myReaction === "like" ? ' on' : '') + (lastPopLike ? ' pop' : '') + '" data-v-react="like" data-vid="' + esc(v.id) + '" title="' + (v._myReaction === "like" ? "Beğenmekten vazgeç" : "Beğendim") + '">' +
              ICONS.thumbUp + ' <span>' + esc(v._likes.toLocaleString("tr-TR")) + '</span>' +
            '</button>' +
            '<button class="act-btn' + (v._myReaction === "dislike" ? ' on' : '') + '" data-v-react="dislike" data-vid="' + esc(v.id) + '" title="Beğenmedim">' +
              ICONS.thumbDown + (canManage ? ' <span>' + esc(v._dislikes.toLocaleString("tr-TR")) + '</span>' : '') +
            '</button>' +
            (ratio !== null ? '<div class="like-ratio"><div style="width:' + ratio + '%"></div></div>' : '') +
          '</div>' +
          '<button class="act-btn" data-share-vid="' + esc(v.id) + '">' + ICONS.share + ' <span>Paylaş</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="chan-row">' +
        '<div data-nav="/@' + esc(ch.handle) + '" style="cursor:pointer">' + renderAvatar(ch.name, ch.avatarUrl, 48) + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<a href="' + BASE + '/@' + esc(ch.handle) + '" data-nav="/@' + esc(ch.handle) + '" style="font-size:14px;font-weight:500">' +
            esc(ch.name) + (ch.verified ? '<span class="vbadge">' + ICONS.verified + '</span>' : '') +
          '</a>' +
          '<div style="font-size:13px;color:var(--text-2)">' + esc((ch._subs || 0).toLocaleString("tr-TR")) + ' abone</div>' +
          '<div style="margin-top:12px;font-size:14px;line-height:20px;white-space:pre-wrap">' +
            esc(v.description || "Açıklama yok") +
          '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0">' +
          (canManage
            ? '<button class="btn-blue" data-edit-vid="' + esc(v.id) + '">Düzenle</button>' +
              '<button class="btn-red" data-ask-del-vid="' + esc(v.id) + '">' + ICONS.trash + '<span>Sil</span></button>'
            : '<button class="sub-btn' + (isSub ? ' subscribed' : '') + '" data-sub-ch="' + esc(ch.id) + '">' +
                (isSub ? "Abone olundu" : "Abone ol") +
              '</button>'
          ) +
        '</div>' +
      '</div>' +
      renderCommentsBlockHtml(v);

    lastPopLike = false;
    if (draftComment) {
      const inp = document.getElementById("new-comment-input");
      if (inp) inp.value = draftComment;
    }

    sideHost.innerHTML =
      '<h3 style="font-size:15px;font-weight:500;margin:0 0 12px">Sıradaki videolar</h3>' +
      (upNext.length > 0
        ? upNext.map((u) =>
            '<div class="upnext-item" data-nav="' + esc(u.isShort ? '/shorts?v=' + u.id : '/watch?v=' + u.id) + '">' +
              '<div class="upnext-thumb">' +
                '<img src="' + esc(u.thumbnailUrl || (BASE + "/lahmacun.png")) + '" alt="">' +
                (u.durationS ? '<span class="vduration">' + esc(formatDuration(u.durationS)) + '</span>' : '') +
              '</div>' +
              '<div style="min-width:0;flex:1">' +
                '<div class="vtitle" style="font-size:13px">' + esc(u.title) + '</div>' +
                '<div class="vsub" style="font-size:12px">' +
                  esc(u.channelName) + (u.channelVerified ? ' ✓' : '') + '<br>' +
                  esc((u.views || 0).toLocaleString("tr-TR")) + ' görüntüleme' +
                '</div>' +
              '</div>' +
            '</div>'
          ).join("")
        : '<p style="font-size:13px;color:var(--text-2)">Başka video bulunmuyor.</p>'
      );

    bindCommonEvents(infoHost);
    bindCommonEvents(sideHost);
  }

  function renderWatchPage(videoId) {
    const main = document.getElementById("main-slot");
    if (!main) return;
    const v = allVideos().find((x) => x.id === videoId);
    if (!v) {
      mountedWatchVideoId = null;
      main.innerHTML = renderEmpty("Video kullanılamıyor", "Bu video kaldırılmış olabilir veya bağlantı hatalı.");
      return;
    }

    if (mountedWatchVideoId === videoId && document.getElementById("watch-player-host")) {
      refreshWatchPanels(videoId);
      return;
    }

    mountedWatchVideoId = videoId;
    local.history = [v.id, ...local.history.filter((id) => id !== v.id)].slice(0, 60);
    saveLocal();

    main.innerHTML =
      '<div class="watch-wrap' + (theaterMode ? ' theater' : '') + '" id="watch-outer">' +
        '<div class="watch-player-col">' +
          '<div id="watch-player-host"></div>' +
          '<div id="watch-info-host"></div>' +
        '</div>' +
        '<aside id="watch-side-host"></aside>' +
      '</div>';

    mountProPlayer(document.getElementById("watch-player-host"), v);
    refreshWatchPanels(videoId);
  }

  // ---------------- Vertical 9:16 Shorts Feed ----------------

  function buildShortRailHtml(s) {
    const canManage = canManageVideo(s);
    const cCount = commentsForVideo(s.id).length;
    return (
      '<button class="srail-btn" data-up-mode="short" title="Shorts yükle"><span class="srail-circle" style="color:#ff0000">' + SHORTS_OUTLINE + '</span><span>Yükle</span></button>' +
      '<button class="srail-btn' + (s._myReaction === "like" ? ' on' : '') + '" data-v-react="like" data-vid="' + esc(s.id) + '">' +
        '<span class="srail-circle">' + ICONS.thumbUp + '</span><span>' + esc(s._likes.toLocaleString("tr-TR")) + '</span>' +
      '</button>' +
      '<button class="srail-btn' + (s._myReaction === "dislike" ? ' on' : '') + '" data-v-react="dislike" data-vid="' + esc(s.id) + '">' +
        '<span class="srail-circle">' + ICONS.thumbDown + '</span><span>Beğenme</span>' +
      '</button>' +
      '<button class="srail-btn" data-short-comments="' + esc(s.id) + '">' +
        '<span class="srail-circle">' + ICONS.comment + '</span><span>' + cCount + '</span>' +
      '</button>' +
      '<button class="srail-btn" data-share-vid="' + esc(s.id) + '">' +
        '<span class="srail-circle">' + ICONS.share + '</span><span>Paylaş</span>' +
      '</button>' +
      (canManage
        ? '<button class="srail-btn" data-ask-del-vid="' + esc(s.id) + '" style="color:var(--red)">' +
            '<span class="srail-circle">' + ICONS.trash + '</span><span>Sil</span>' +
          '</button>'
        : '')
    );
  }

  function buildShortSubHtml(s) {
    if (canManageVideo(s)) return "";
    const isSub = Boolean(local.subscriptions[s.channelId]);
    return '<button class="sub-btn' + (isSub ? ' subscribed' : '') + '" style="height:30px;padding:0 12px;font-size:12px" data-sub-ch="' + esc(s.channelId) + '">' + (isSub ? "Abone olundu" : "Abone ol") + '</button>';
  }

  function refreshShortsControls() {
    const stage = document.getElementById("shorts-stage");
    if (!stage) return false;
    const map = new Map(allVideos().map((v) => [v.id, v]));
    stage.querySelectorAll("[data-short-slide]").forEach((sl) => {
      const sid = sl.getAttribute("data-short-slide");
      const s = map.get(sid);
      if (!s) return;
      const railHost = sl.querySelector("[data-short-rail-host]");
      const subHost = sl.querySelector("[data-short-sub-host]");
      if (railHost) {
        railHost.innerHTML = buildShortRailHtml(s);
        bindCommonEvents(railHost);
      }
      if (subHost) {
        subHost.innerHTML = buildShortSubHtml(s);
        bindCommonEvents(subHost);
      }
    });
    return true;
  }

  function renderShortsPage(startVid) {
    const main = document.getElementById("main-slot");
    if (!main) return;
    mountedWatchVideoId = null;
    let shorts = allVideos().filter((v) => v.isShort);
    if (startVid) {
      const target = shorts.find((s) => s.id === startVid) || allVideos().find((s) => s.id === startVid);
      if (target) shorts = [target, ...shorts.filter((s) => s.id !== target.id)];
    }

    if (shorts.length === 0) {
      main.innerHTML = renderEmpty(
        "Henüz Shorts videosu yok",
        "Hemen ilk dikey Shorts videonuzu yükleyip akışı başlatabilirsiniz.",
        '<button class="btn-blue" data-up-mode="short">+ Shorts Videosu Yükle</button>'
      );
      bindCommonEvents(main);
      return;
    }

    main.innerHTML =
      '<div class="shorts-stage" id="shorts-stage">' +
        shorts.map((s) => (
          '<section class="short-slide" data-short-slide="' + esc(s.id) + '">' +
            '<div class="short-frame" data-short-frame="' + esc(s.id) + '">' +
              '<video src="' + esc(s.videoUrl) + '" poster="' + esc(s.thumbnailUrl || "") + '" loop playsinline preload="metadata"></video>' +
              '<div class="short-hold2x-host"></div>' +
              '<div class="short-heart-host"></div>' +
              '<div class="short-overlay">' +
                '<div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">' +
                  '<div data-nav="/@' + esc(s.channelHandle) + '" style="cursor:pointer;display:flex;align-items:center;gap:8px">' +
                    renderAvatar(s.channelName, s.channelAvatarUrl, 32) +
                    '<strong style="font-size:14px">@' + esc(s.channelHandle) + (s.channelVerified ? ' ✓' : '') + '</strong>' +
                  '</div>' +
                  '<span data-short-sub-host="' + esc(s.id) + '">' + buildShortSubHtml(s) + '</span>' +
                '</div>' +
                '<div style="font-size:14px;line-height:19px">' + esc(s.title) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="short-rail" data-short-rail-host="' + esc(s.id) + '">' +
              buildShortRailHtml(s) +
            '</div>' +
          '</section>'
        )).join("") +
      '</div>';

    bindCommonEvents(main);

    const stage = main.querySelector("#shorts-stage");
    const slides = [...main.querySelectorAll("[data-short-slide]")];
    const io = new IntersectionObserver((entries) => {
      for (const ent of entries) {
        const vidEl = ent.target.querySelector("video");
        if (!vidEl) continue;
        if (ent.isIntersecting) vidEl.play().catch(() => {});
        else { vidEl.playbackRate = 1; vidEl.pause(); }
      }
    }, { root: stage, threshold: 0.65 });

    slides.forEach((sl) => {
      io.observe(sl);
      const frame = sl.querySelector(".short-frame");
      const vidEl = sl.querySelector("video");
      const holdHost = sl.querySelector(".short-hold2x-host");
      const heartHost = sl.querySelector(".short-heart-host");
      const sid = sl.getAttribute("data-short-slide");
      let sHoldTimer = null;
      let sHolding = false;
      let sSuppressClick = false;

      const stopShortHold = () => {
        if (sHoldTimer) { clearTimeout(sHoldTimer); sHoldTimer = null; }
        if (sHolding) {
          sHolding = false;
          vidEl.playbackRate = 1;
          holdHost.innerHTML = "";
        }
      };

      frame?.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || e.target.closest("button") || e.target.closest("[data-nav]")) return;
        sSuppressClick = false;
        if (sHoldTimer) clearTimeout(sHoldTimer);
        sHoldTimer = setTimeout(() => {
          sHoldTimer = null;
          sHolding = true;
          sSuppressClick = true;
          vidEl.playbackRate = 2;
          if (vidEl.paused) vidEl.play().catch(() => {});
          holdHost.innerHTML = '<div class="ytp-hold-2x"><span>2x hızda</span><span class="ff-arrows">▸▸</span></div>';
        }, 220);
      });
      frame?.addEventListener("pointerup", stopShortHold);
      frame?.addEventListener("pointercancel", () => { sSuppressClick = false; stopShortHold(); });
      frame?.addEventListener("pointerleave", () => { sSuppressClick = false; stopShortHold(); });
      frame?.addEventListener("contextmenu", (e) => { if (sHolding || sHoldTimer) e.preventDefault(); });

      frame?.addEventListener("click", (e) => {
        if (e.target.closest("button") || e.target.closest("[data-nav]")) return;
        if (sSuppressClick) { sSuppressClick = false; return; }
        if (vidEl.paused) vidEl.play().catch(() => {});
        else vidEl.pause();
      });
      frame?.addEventListener("dblclick", () => {
        heartHost.innerHTML = '<div class="short-heart-pop">❤</div>';
        if (local.currentUser && local.videoReactions[sid] !== "like") {
          local.videoReactions[sid] = "like";
          saveLocal();
          refreshShortsControls();
        }
      });
    });
  }

  // ---------------- Channel, Studio & Full Admin Panel ----------------

  function renderChannelPage(handleRaw) {
    const clean = handleRaw.replace(/^@/, "").toLowerCase();
    const ch = allChannels().find((c) => c.handle.toLowerCase() === clean);
    if (!ch) return renderEmpty("Kanal bulunamadı", "Aradığınız kanal mevcut değil.");
    if (ch.banned && !local.currentUser?.isAdmin) {
      return renderEmpty("Bu kanal askıya alındı", "Topluluk kuralları ihlali nedeniyle bu kanal kapatılmıştır.");
    }
    const allChVids = allVideos().filter((v) => v.channelHandle.toLowerCase() === clean);
    const vids = channelTab === "shorts" ? allChVids.filter((v) => v.isShort) : allChVids.filter((v) => !v.isShort);
    const isSub = Boolean(local.subscriptions[ch.id]);
    const me = local.currentUser;
    const isMine = Boolean(me && me.handle.toLowerCase() === clean);

    return (
      '<div>' +
        (ch.bannerUrl ? '<img class="chan-banner" src="' + esc(ch.bannerUrl) + '" alt="">' : '<div class="chan-banner"></div>') +
        '<div class="chan-header">' +
          renderAvatar(ch.name, ch.avatarUrl, 80) +
          '<div style="flex:1;min-width:200px">' +
            '<h1 style="margin:0;font-size:24px;font-weight:400;display:flex;align-items:center;gap:6px">' +
              esc(ch.name) +
              (ch.verified ? '<span class="vbadge" title="Doğrulanmış Kanal">' + ICONS.verified + '</span>' : '') +
              (ch.isFounder ? '<span class="pill" style="background:#ff0000">Kurucu</span>' : ch.isAdmin ? '<span class="pill" style="background:var(--link)">Yönetici</span>' : '') +
            '</h1>' +
            '<div style="font-size:14px;color:var(--text-2);margin-top:4px">@' + esc(ch.handle) + ' · ' + esc((ch._subs || 0).toLocaleString("tr-TR")) + ' abone · ' + allChVids.length + ' video</div>' +
            (ch.description ? '<p style="font-size:13px;color:var(--text-2);margin:8px 0 0">' + esc(ch.description) + '</p>' : '') +
          '</div>' +
          (isMine
            ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                '<label class="btn-blue" style="display:inline-flex;align-items:center;cursor:pointer">Profil fotoğrafı seç<input type="file" id="avatar-file-input" accept="image/*" style="display:none"></label>' +
                '<label class="btn-text" style="display:inline-flex;align-items:center;cursor:pointer;border:1px solid var(--divider)">Kapak resmi seç<input type="file" id="banner-file-input" accept="image/*" style="display:none"></label>' +
                '<button class="btn-text" data-up-mode="video">Video yükle</button>' +
              '</div>'
            : '<button class="sub-btn' + (isSub ? ' subscribed' : '') + '" data-sub-ch="' + esc(ch.id) + '">' + (isSub ? "Abone olundu" : "Abone ol") + '</button>'
          ) +
        '</div>' +
        '<div class="chan-tabs">' +
          '<button class="chan-tab' + (channelTab === "videos" ? ' active' : '') + '" data-ch-tab="videos">Videolar (' + allChVids.filter((v) => !v.isShort).length + ')</button>' +
          '<button class="chan-tab' + (channelTab === "shorts" ? ' active' : '') + '" data-ch-tab="shorts">Shorts (' + allChVids.filter((v) => v.isShort).length + ')</button>' +
          '<button class="chan-tab' + (channelTab === "about" ? ' active' : '') + '" data-ch-tab="about">Hakkında</button>' +
        '</div>' +
        '<div class="feed-wrap">' +
          (channelTab === "about"
            ? '<div style="max-width:680px;background:var(--bg-surface);border:1px solid var(--divider);padding:20px;border-radius:3px">' +
                '<h3 style="margin:0 0 8px">Açıklama</h3>' +
                '<p style="color:var(--text-2);line-height:20px">' + esc(ch.description || "Bu kanal henüz bir açıklama eklemedi.") + '</p>' +
              '</div>'
            : vids.length > 0
              ? '<div class="video-grid">' + vids.map((v, i) => renderVideoCard(v, i)).join("") + '</div>'
              : renderEmpty(
                  channelTab === "shorts" ? "Bu kanalda henüz Shorts yok" : "Bu kanalda henüz video yok",
                  "Yüklenen herkese açık içerikler burada görünür."
                )
          ) +
        '</div>' +
      '</div>'
    );
  }

  function renderStudioPage() {
    const me = local.currentUser;
    if (!me) {
      return renderEmpty(
        "Stüdyo için giriş yapın",
        "Videolarınızı, Shorts içeriklerinizi ve kanalınızı yönetmek için giriş yapın.",
        '<button class="btn-blue" data-open-modal="login">Giriş Yap</button>'
      );
    }
    const myVids = allVideos().filter((v) => v.channelHandle.toLowerCase() === me.handle.toLowerCase());
    return (
      '<div class="admin-wrap">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px">' +
          '<div>' +
            '<h1 style="margin:0;font-size:22px;font-weight:500">Kanal İçeriği ve Stüdyo</h1>' +
            '<p style="margin:4px 0 0;color:var(--text-2)">Videolarınızı ve Shorts içeriklerinizi yükleyin, düzenleyin veya silin.</p>' +
          '</div>' +
          '<div style="display:flex;gap:8px">' +
            '<button class="btn-blue" data-up-mode="video">+ Video Yükle</button>' +
            '<button class="btn-red" data-up-mode="short">+ Shorts Yükle</button>' +
          '</div>' +
        '</div>' +
        (myVids.length === 0
          ? renderEmpty("Henüz içerik yüklemediniz", "Yukarıdaki Video Yükle veya Shorts Yükle düğmesiyle başlayın.")
          : '<div>' +
              myVids.map((v) =>
                '<div class="admin-row">' +
                  '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
                    '<img src="' + esc(v.thumbnailUrl || (BASE + "/lahmacun.png")) + '" style="width:96px;height:54px;object-fit:cover;background:#000;border-radius:2px" alt="">' +
                    '<div style="min-width:0">' +
                      '<a href="#" data-nav="' + esc(v.isShort ? '/shorts?v=' + v.id : '/watch?v=' + v.id) + '" style="font-weight:500;font-size:14px">' + esc(v.title) + '</a>' +
                      '<div style="font-size:12px;color:var(--text-2);margin-top:3px">' +
                        (v.isShort ? '<span class="pill" style="background:#cc0000;margin:0 6px 0 0">SHORTS</span>' : '') +
                        esc((v.views || 0) + ' görüntüleme · ' + v._likes + ' beğeni · ' + timeAgoTr(v.publishedAt)) +
                      '</div>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:flex;gap:8px">' +
                    '<button class="btn-text" style="border:1px solid var(--divider)" data-toggle-short="' + esc(v.id) + '">' + (v.isShort ? "Normal Video Yap" : "Shorts Yap") + '</button>' +
                    '<button class="btn-text" style="border:1px solid var(--divider)" data-edit-vid="' + esc(v.id) + '">Düzenle</button>' +
                    '<button class="btn-red" data-ask-del-vid="' + esc(v.id) + '">' + ICONS.trash + '<span>Sil</span></button>' +
                  '</div>' +
                '</div>'
              ).join("") +
            '</div>'
        ) +
      '</div>'
    );
  }

  function renderAdminPage() {
    const me = local.currentUser;
    if (!me || !me.isAdmin) {
      return renderEmpty(
        "Yönetici Yetkisi Gerekli",
        "Yönetici paneline erişmek için Gekdake veya yetkili yönetici hesabıyla giriş yapın.",
        '<button class="btn-blue" data-open-modal="login">Gekdake / Yönetici Girişi</button>'
      );
    }
    const channels = allChannels();
    const videos = allVideos(true);
    const comments = allCommentsEverywhere();
    const q = adminSearch.trim().toLowerCase();
    const filtChannels = channels.filter((c) => !q || c.handle.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
    const filtVideos = videos.filter((v) => !q || v.title.toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q));

    return (
      '<div class="admin-wrap">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px">' +
          '<div>' +
            '<h1 style="margin:0;font-size:24px;font-weight:500;display:flex;align-items:center;gap:8px">' +
              '<span style="color:var(--mark);display:inline-flex">' + ICONS.shield + '</span>' +
              '<span>LahmacunTube Yönetici Paneli</span>' +
            '</h1>' +
            '<p style="margin:4px 0 0;color:var(--text-2)">Hoş geldin ' + esc(me.displayName) + ' — Kullanıcı banlama, yönetici ekleme, rozet verme ve tüm içerikleri yönetme merkezi.</p>' +
          '</div>' +
        '</div>' +
        '<div class="admin-stats">' +
          '<div class="stat-card"><div class="stat-num">' + channels.length + '</div><div class="stat-lbl">Toplam Kanal</div></div>' +
          '<div class="stat-card"><div class="stat-num">' + channels.filter((c) => c.isAdmin).length + '</div><div class="stat-lbl">Yöneticiler</div></div>' +
          '<div class="stat-card"><div class="stat-num" style="color:var(--red)">' + channels.filter((c) => c.banned).length + '</div><div class="stat-lbl">Banlı Hesaplar</div></div>' +
          '<div class="stat-card"><div class="stat-num">' + videos.length + '</div><div class="stat-lbl">Toplam Video</div></div>' +
          '<div class="stat-card"><div class="stat-num">' + videos.filter((v) => v.isShort).length + '</div><div class="stat-lbl">Shorts</div></div>' +
          '<div class="stat-card"><div class="stat-num">' + comments.length + '</div><div class="stat-lbl">Yorumlar</div></div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px">' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
            '<button class="' + (adminTab === "users" ? 'btn-blue' : 'btn-text') + '" data-adm-tab="users">Kullanıcılar, Ban & Yönetici Ekle</button>' +
            '<button class="' + (adminTab === "videos" ? 'btn-blue' : 'btn-text') + '" data-adm-tab="videos">Tüm Videolar & Silme (' + videos.length + ')</button>' +
            '<button class="' + (adminTab === "comments" ? 'btn-blue' : 'btn-text') + '" data-adm-tab="comments">Yorum Denetimi (' + comments.length + ')</button>' +
            '<button class="' + (adminTab === "words" ? 'btn-blue' : 'btn-text') + '" data-adm-tab="words">Yasaklı Kelimeler (' + local.blockedWords.length + ')</button>' +
          '</div>' +
          '<input id="adm-search" value="' + esc(adminSearch) + '" placeholder="Kanal veya video ara..." style="height:36px;padding:0 12px;border:1px solid var(--input-border);background:var(--input-bg);color:var(--text-1);border-radius:2px;min-width:220px">' +
        '</div>' +
        (adminTab === "users"
          ? '<div style="background:var(--bg-surface);border:1px solid var(--divider);padding:14px;margin-bottom:14px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">' +
              '<input id="adm-target-handle" placeholder="@kullaniciadi yazın (yönetici ekle / banla / rozet ver)" style="flex:1;min-width:220px;height:36px;padding:0 12px;border:1px solid var(--input-border);background:var(--input-bg);color:var(--text-1);border-radius:2px">' +
              '<button class="btn-blue" id="adm-quick-admin">+ Yönetici Ekle</button>' +
              '<button class="btn-text" style="border:1px solid var(--divider)" id="adm-quick-verify">Doğrulama Rozeti Ver ✓</button>' +
              '<button class="btn-red" id="adm-quick-ban">Hesabı Banla</button>' +
            '</div>' +
            '<div>' +
              filtChannels.map((c) =>
                '<div class="admin-row">' +
                  '<div style="display:flex;align-items:center;gap:12px">' +
                    renderAvatar(c.name, c.avatarUrl, 40) +
                    '<div>' +
                      '<div style="font-weight:500;display:flex;align-items:center;flex-wrap:wrap">' +
                        '<a href="#" data-nav="/@' + esc(c.handle) + '">' + esc(c.name) + '</a>' +
                        (c.verified ? '<span class="vbadge">' + ICONS.verified + '</span>' : '') +
                        (c.isFounder ? '<span class="pill" style="background:#ff0000">Kurucu</span>' : '') +
                        (c.isAdmin && !c.isFounder ? '<span class="pill" style="background:var(--link)">Yönetici</span>' : '') +
                        (c.banned ? '<span class="pill" style="background:#111">BANLI</span>' : '') +
                      '</div>' +
                      '<div style="font-size:12px;color:var(--text-2)">@' + esc(c.handle) + ' · ' + (c._subs || 0) + ' abone</div>' +
                    '</div>' +
                  '</div>' +
                  (!c.isFounder
                    ? '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                        '<button class="btn-text" style="border:1px solid var(--divider);height:32px;font-size:12px" data-adm-role="' + esc(c.handle) + '">' + (c.isAdmin ? "Yöneticiliği Al" : "Yönetici Yap") + '</button>' +
                        '<button class="btn-text" style="border:1px solid var(--divider);height:32px;font-size:12px" data-adm-verify="' + esc(c.handle) + '">' + (c.verified ? "Rozeti Kaldır" : "Rozet Ver ✓") + '</button>' +
                        '<button class="btn-red" style="height:32px;font-size:12px;background:' + (c.banned ? '#2ba640' : 'var(--red)') + '" data-adm-ban="' + esc(c.handle) + '">' + (c.banned ? "Banı Kaldır" : "Banla") + '</button>' +
                      '</div>'
                    : '<span style="font-size:12px;color:var(--text-2)">Kurucu hesap korumalı</span>'
                  ) +
                '</div>'
              ).join("") +
            '</div>'
          : adminTab === "videos"
            ? (filtVideos.length === 0
                ? '<p style="color:var(--text-2)">Video bulunamadı.</p>'
                : '<div>' +
                    filtVideos.map((v) =>
                      '<div class="admin-row">' +
                        '<div style="display:flex;align-items:center;gap:12px;min-width:0">' +
                          '<img src="' + esc(v.thumbnailUrl || (BASE + "/lahmacun.png")) + '" style="width:88px;height:50px;object-fit:cover;background:#000;border-radius:2px" alt="">' +
                          '<div style="min-width:0">' +
                            '<a href="#" data-nav="' + esc(v.isShort ? '/shorts?v=' + v.id : '/watch?v=' + v.id) + '" style="font-weight:500">' + esc(v.title) + '</a>' +
                            '<div style="font-size:12px;color:var(--text-2)">@' + esc(v.channelHandle) + ' · ' + (v.isShort ? "Shorts" : "Normal Video") + ' · ' + v._likes + ' beğeni</div>' +
                          '</div>' +
                        '</div>' +
                        '<div style="display:flex;gap:8px">' +
                          '<button class="btn-text" style="border:1px solid var(--divider);height:32px;font-size:12px" data-toggle-short="' + esc(v.id) + '">' + (v.isShort ? "Shorts'tan Çıkar" : "Shorts Yap") + '</button>' +
                          '<button class="btn-red" style="height:32px;font-size:12px" data-ask-del-vid="' + esc(v.id) + '">' + ICONS.trash + '<span>Sil</span></button>' +
                        '</div>' +
                      '</div>'
                    ).join("") +
                  '</div>'
              )
            : adminTab === "comments"
              ? (comments.length === 0
                  ? '<p style="color:var(--text-2)">Henüz yorum yok.</p>'
                  : '<div>' +
                      comments.map((c) =>
                        '<div class="admin-row">' +
                          '<div style="min-width:0">' +
                            '<div style="font-size:12px;color:var(--text-2)"><b>@' + esc(c.author.handle) + '</b> · ' + esc(c.videoTitle) + '</div>' +
                            '<div style="margin-top:3px">' + esc(c.body) + '</div>' +
                          '</div>' +
                          '<button class="btn-red" style="height:32px;font-size:12px" data-c-del="' + esc(c.id) + '">' + ICONS.trash + '<span>Sil</span></button>' +
                        '</div>'
                      ).join("") +
                    '</div>'
                )
              : '<div style="background:var(--bg-surface);border:1px solid var(--divider);padding:16px">' +
                  '<div style="display:flex;gap:8px;margin-bottom:14px">' +
                    '<input id="adm-word-input" placeholder="Engellenecek kelime..." style="flex:1;height:36px;padding:0 12px;border:1px solid var(--input-border);background:var(--input-bg);color:var(--text-1)">' +
                    '<button class="btn-blue" id="adm-word-add">Kelime Ekle</button>' +
                  '</div>' +
                  '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
                    (local.blockedWords.length === 0
                      ? '<span style="color:var(--text-2)">Henüz yasaklı kelime eklenmedi.</span>'
                      : local.blockedWords.map((w) =>
                          '<span style="background:var(--bg-sub);padding:5px 12px;border-radius:16px;display:inline-flex;align-items:center;gap:8px">' +
                            esc(w) + '<button style="border:none;background:none;color:var(--red);cursor:pointer;font-weight:700" data-rm-word="' + esc(w) + '">×</button>' +
                          '</span>'
                        ).join("")
                    ) +
                  '</div>' +
                '</div>'
        ) +
      '</div>'
    );
  }

  // ---------------- Main Page Dispatcher ----------------

  function renderMainSlot() {
    ensureShell();
    const main = document.getElementById("main-slot");
    if (!main) return;
    const { path, query } = currentRoute();

    if (isWatchRoute(path, query)) {
      renderWatchPage(query.get("v") || "");
      return;
    }
    mountedWatchVideoId = null;

    if (isShortsRoute(path)) {
      renderShortsPage(query.get("v") || "");
      return;
    }

    const vids = allVideos();
    let html = "";

    if (path.startsWith("/@")) {
      html = renderChannelPage(decodeURIComponent(path.slice(1)));
    } else if (path === "/admin") {
      html = renderAdminPage();
    } else if (path === "/studio" || path === "/upload") {
      html = renderStudioPage();
    } else if (path === "/trending") {
      const sorted = [...vids].sort((a, b) => (b.views || 0) - (a.views || 0));
      html = sorted.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">Trendler</h1><div class="video-grid">' + sorted.map((v, i) => renderVideoCard(v, i)).join("") + '</div></div>'
        : renderEmpty("Trendlerde henüz video yok", "Videolar izlendikçe burada sıralanır.");
    } else if (path === "/subscriptions") {
      const subIds = new Set(Object.keys(local.subscriptions).filter((k) => local.subscriptions[k]));
      const subVids = vids.filter((v) => subIds.has(v.channelId));
      html = subVids.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">Abonelikler</h1><div class="video-grid">' + subVids.map((v, i) => renderVideoCard(v, i)).join("") + '</div></div>'
        : renderEmpty("Abonelik akışınız boş", "Abone olduğunuz kanalların yeni videoları burada görünür.");
    } else if (path === "/history") {
      const histVids = local.history.map((id) => vids.find((v) => v.id === id)).filter(Boolean);
      html = histVids.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">İzleme geçmişi</h1><div class="video-grid">' + histVids.map((v, i) => renderVideoCard(v, i)).join("") + '</div></div>'
        : renderEmpty("İzleme geçmişi boş", "İzlediğiniz videolar burada listelenir.");
    } else if (path === "/results") {
      const q = (query.get("search_query") || "").trim().toLowerCase();
      const hits = vids.filter((v) => v.title.toLowerCase().includes(q) || (v.description || "").toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q));
      html = hits.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">"' + esc(query.get("search_query") || "") + '" için arama sonuçları</h1><div class="video-grid">' + hits.map((v, i) => renderVideoCard(v, i)).join("") + '</div></div>'
        : renderEmpty("Sonuç bulunamadı", "Farklı anahtar kelimelerle tekrar aramayı deneyin.");
    } else {
      const homeVids = vids.filter((v) => !v.isShort);
      const homeShorts = vids.filter((v) => v.isShort);
      html = vids.length > 0
        ? '<div class="feed-wrap">' +
            (homeVids.length > 0 ? '<div class="video-grid">' + homeVids.map((v, i) => renderVideoCard(v, i)).join("") + '</div>' : '') +
            (homeShorts.length > 0
              ? '<div style="margin-top:32px;border-top:1px solid var(--divider);padding-top:20px">' +
                  '<h2 style="margin:0 0 16px;font-size:18px;font-weight:500;display:flex;align-items:center;gap:8px">' + SHORTS_ACTIVE + '<span>Shorts</span></h2>' +
                  '<div class="video-grid">' + homeShorts.map((v, i) => renderVideoCard(v, i)).join("") + '</div>' +
                '</div>'
              : '') +
          '</div>'
        : renderEmpty("Burada henüz bir şey yok", "Herkese açık videolar yüklendikten sonra burada görünür.");
    }

    main.innerHTML = html;
    bindCommonEvents(main);
    bindCardHoverPreviews(main);
    bindChannelAndAdminEvents(main);
  }

  function bindCardHoverPreviews(scope) {
    scope.querySelectorAll("[data-vcard]").forEach((card) => {
      let timer = null;
      const thumbWrap = card.querySelector(".vthumb-wrap");
      const vurl = card.getAttribute("data-vurl");
      if (!thumbWrap || !vurl) return;
      card.addEventListener("mouseenter", () => {
        timer = setTimeout(() => {
          if (thumbWrap.querySelector("video.vpreview")) return;
          const pv = document.createElement("video");
          pv.className = "vpreview";
          pv.src = vurl;
          pv.muted = true;
          pv.loop = true;
          pv.playsInline = true;
          thumbWrap.appendChild(pv);
          pv.play().catch(() => { pv.remove(); });
        }, 550);
      });
      card.addEventListener("mouseleave", () => {
        clearTimeout(timer);
        thumbWrap.querySelector("video.vpreview")?.remove();
      });
    });
  }

  function bindChannelAndAdminEvents(scope) {
    scope.querySelectorAll("[data-ch-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        channelTab = b.getAttribute("data-ch-tab");
        renderMainSlot();
      });
    });
    scope.querySelector("#avatar-file-input")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f || !local.currentUser) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        local.currentUser.avatarUrl = dataUrl;
        const u = local.users.find((x) => x.handle.toLowerCase() === local.currentUser.handle.toLowerCase());
        if (u) u.avatarUrl = dataUrl;
        saveLocal();
        showToast("Profil fotoğrafı güncellendi");
        renderAll();
      };
      reader.readAsDataURL(f);
    });
    scope.querySelector("#banner-file-input")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f || !local.currentUser) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        local.currentUser.bannerUrl = dataUrl;
        const u = local.users.find((x) => x.handle.toLowerCase() === local.currentUser.handle.toLowerCase());
        if (u) u.bannerUrl = dataUrl;
        saveLocal();
        showToast("Kanal kapak resmi güncellendi");
        renderMainSlot();
      };
      reader.readAsDataURL(f);
    });

    // Admin events
    scope.querySelectorAll("[data-adm-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        adminTab = b.getAttribute("data-adm-tab");
        renderMainSlot();
      });
    });
    scope.querySelector("#adm-search")?.addEventListener("input", (e) => {
      adminSearch = e.target.value;
      renderMainSlot();
      const inp = document.getElementById("adm-search");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });

    function cleanH(val) { return String(val || "").trim().replace(/^@/, "").toLowerCase(); }
    scope.querySelector("#adm-quick-admin")?.addEventListener("click", () => {
      const h = cleanH(document.getElementById("adm-target-handle")?.value);
      if (!h) return;
      local.roleOverrides[h] = true;
      saveLocal();
      showToast("@" + h + " yönetici olarak eklendi");
      renderMainSlot();
    });
    scope.querySelector("#adm-quick-verify")?.addEventListener("click", () => {
      const h = cleanH(document.getElementById("adm-target-handle")?.value);
      if (!h) return;
      local.verifiedOverrides[h] = true;
      saveLocal();
      showToast("@" + h + " kanalına doğrulama rozeti verildi");
      renderMainSlot();
    });
    scope.querySelector("#adm-quick-ban")?.addEventListener("click", () => {
      const h = cleanH(document.getElementById("adm-target-handle")?.value);
      if (!h) return;
      if (isUserFounder(h)) { showToast("Kurucu hesap (Gekdake) banlanamaz!"); return; }
      local.bannedHandles[h] = true;
      saveLocal();
      showToast("@" + h + " hesabı banlandı");
      renderMainSlot();
    });

    scope.querySelectorAll("[data-adm-role]").forEach((b) => {
      b.addEventListener("click", () => {
        const h = cleanH(b.getAttribute("data-adm-role"));
        const ch = allChannels().find((x) => x.handle.toLowerCase() === h);
        local.roleOverrides[h] = !ch?.isAdmin;
        saveLocal();
        showToast(local.roleOverrides[h] ? "@" + h + " yönetici yapıldı" : "@" + h + " yöneticiliği alındı");
        renderMainSlot();
      });
    });
    scope.querySelectorAll("[data-adm-verify]").forEach((b) => {
      b.addEventListener("click", () => {
        const h = cleanH(b.getAttribute("data-adm-verify"));
        const ch = allChannels().find((x) => x.handle.toLowerCase() === h);
        local.verifiedOverrides[h] = !ch?.verified;
        saveLocal();
        showToast(local.verifiedOverrides[h] ? "Doğrulama rozeti verildi" : "Rozet kaldırıldı");
        renderMainSlot();
      });
    });
    scope.querySelectorAll("[data-adm-ban]").forEach((b) => {
      b.addEventListener("click", () => {
        const h = cleanH(b.getAttribute("data-adm-ban"));
        if (isUserFounder(h)) { showToast("Kurucu hesap (Gekdake) banlanamaz!"); return; }
        local.bannedHandles[h] = !local.bannedHandles[h];
        saveLocal();
        showToast(local.bannedHandles[h] ? "@" + h + " banlandı" : "@" + h + " banı kaldırıldı");
        renderMainSlot();
      });
    });
    scope.querySelector("#adm-word-add")?.addEventListener("click", () => {
      const w = String(document.getElementById("adm-word-input")?.value || "").trim().toLowerCase();
      if (!w) return;
      if (!local.blockedWords.includes(w)) local.blockedWords.push(w);
      saveLocal();
      showToast("Yasaklı kelime eklendi");
      renderMainSlot();
    });
    scope.querySelectorAll("[data-rm-word]").forEach((b) => {
      b.addEventListener("click", () => {
        const w = b.getAttribute("data-rm-word");
        local.blockedWords = local.blockedWords.filter((x) => x !== w);
        saveLocal();
        renderMainSlot();
      });
    });
  }

  // ---------------- Modals (Auth, Pro Studio Uploader, Video Edit/Delete, Shorts Comments) ----------------

  async function extractVideoFramesAndMeta(file, blobUrl) {
    return new Promise((resolve) => {
      const tv = document.createElement("video");
      tv.preload = "metadata";
      tv.muted = true;
      tv.src = blobUrl;
      const frames = [];
      let w = 1920, h = 1080, dur = 0;
      const ratios = [0.15, 0.5, 0.82];
      let idx = 0;

      tv.onloadedmetadata = () => {
        w = tv.videoWidth || 1920;
        h = tv.videoHeight || 1080;
        dur = Number.isFinite(tv.duration) ? tv.duration : 0;
        if (dur <= 0) { resolve({ duration: 0, width: w, height: h, frames: [] }); return; }
        tv.currentTime = Math.max(0.1, dur * ratios[0]);
      };
      tv.onseeked = () => {
        try {
          const c = document.createElement("canvas");
          c.width = 640;
          c.height = Math.max(360, Math.round((640 * h) / Math.max(1, w)));
          c.getContext("2d").drawImage(tv, 0, 0, c.width, c.height);
          frames.push(c.toDataURL("image/webp", 0.84));
        } catch {}
        idx++;
        if (idx < ratios.length && dur > 0) {
          tv.currentTime = Math.min(dur - 0.05, dur * ratios[idx]);
        } else {
          resolve({ duration: dur, width: w, height: h, frames });
        }
      };
      tv.onerror = () => resolve({ duration: 0, width: 1920, height: 1080, frames: [] });
    });
  }

  async function beginUploadFile(file) {
    if (!file) return;
    const blobUrl = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\\.[^.]+$/, "").slice(0, 100) || "Yeni Video";
    uploadState = {
      file,
      blobUrl,
      frames: [],
      selectedThumb: null,
      duration: 0,
      width: 1920,
      height: 1080,
      progress: 35,
      isShort: uploadPresetShort,
      title: cleanTitle,
      desc: "",
      visibility: "public",
      quality: "8K 240FPS"
    };
    renderModalSlot();

    const meta = await extractVideoFramesAndMeta(file, blobUrl);
    if (!uploadState) return;
    uploadState.duration = meta.duration;
    uploadState.width = meta.width;
    uploadState.height = meta.height;
    uploadState.frames = meta.frames;
    uploadState.selectedThumb = meta.frames[0] || null;
    if (meta.height > meta.width && meta.duration > 0 && meta.duration <= 60) {
      uploadState.isShort = true;
    }
    uploadState.progress = 100;
    renderModalSlot();
  }

  function renderModalSlot() {
    ensureShell();
    const slot = document.getElementById("modal-slot");
    if (!slot) return;

    if (deletingVideoId) {
      const v = allVideos(true).find((x) => x.id === deletingVideoId);
      slot.innerHTML =
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<h2 style="margin:0 0 10px;font-size:18px;font-weight:500">Videoyu kalıcı olarak sil</h2>' +
            '<p style="margin:0 0 20px;font-size:14px;color:var(--text-2)">"' + esc(v?.title || "") + '" videosunu kalıcı olarak silmek istediğinize emin misiniz?</p>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px">' +
              '<button class="btn-text" data-close-modal>İptal</button>' +
              '<button class="btn-red" id="btn-confirm-del-vid">Videoyu Sil</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      bindModalEvents(slot);
      return;
    }

    if (editingVideoId) {
      const v = allVideos(true).find((x) => x.id === editingVideoId);
      if (v) {
        slot.innerHTML =
          '<div class="modal-backdrop" data-close-modal>' +
            '<div class="modal-card" onclick="event.stopPropagation()">' +
              '<h2 style="margin:0 0 14px;font-size:18px;font-weight:500">Videoyu düzenle</h2>' +
              '<form id="edit-vid-form">' +
                '<div class="field"><label>Başlık</label><input id="ev-title" required maxlength="100" value="' + esc(v.title) + '"></div>' +
                '<div class="field"><label>Açıklama</label><textarea id="ev-desc" rows="4">' + esc(v.description || "") + '</textarea></div>' +
                '<div class="field"><label>Tür</label>' +
                  '<select id="ev-short">' +
                    '<option value="0"' + (!v.isShort ? ' selected' : '') + '>Normal Video (16:9 · 8K 240fps)</option>' +
                    '<option value="1"' + (v.isShort ? ' selected' : '') + '>Shorts Videosu (9:16 Dikey)</option>' +
                  '</select>' +
                '</div>' +
                '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">' +
                  '<button type="button" class="btn-text" data-close-modal>İptal</button>' +
                  '<button type="submit" class="btn-blue">Kaydet</button>' +
                '</div>' +
              '</form>' +
            '</div>' +
          '</div>';
        bindModalEvents(slot);
        return;
      }
    }

    if (shortsCommentsVideoId) {
      const v = allVideos().find((x) => x.id === shortsCommentsVideoId);
      if (v) {
        slot.innerHTML =
          '<div class="modal-backdrop" data-close-modal>' +
            '<div class="modal-card" style="max-width:520px;max-height:82vh;overflow-y:auto" onclick="event.stopPropagation()">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--divider);padding-bottom:10px">' +
                '<strong style="font-size:16px">Shorts Yorumları</strong>' +
                '<button class="btn-text" data-close-modal>Kapat</button>' +
              '</div>' +
              renderCommentsBlockHtml(v) +
            '</div>' +
          '</div>';
        bindCommonEvents(slot);
        bindModalEvents(slot);
        return;
      }
    }

    if (deletingCommentId) {
      slot.innerHTML =
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<h2 style="margin:0 0 10px;font-size:18px;font-weight:500">Yorumu sil</h2>' +
            '<p style="margin:0 0 20px;font-size:14px;color:var(--text-2)">Bu yorum kalıcı olarak silinsin mi?</p>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px">' +
              '<button class="btn-text" data-close-modal>İptal</button>' +
              '<button class="btn-red" data-confirm-del="' + esc(deletingCommentId) + '">Sil</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      bindModalEvents(slot);
      return;
    }

    if (!modalMode) { slot.innerHTML = ""; return; }

    if (modalMode === "login" || modalMode === "signup") {
      const isSignup = modalMode === "signup";
      slot.innerHTML =
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<div style="display:flex;align-items:center;gap:8px;justify-content:center;margin-bottom:14px">' +
              '<img src="' + BASE + '/lahmacun.png" width="32" height="32" alt="">' +
              '<strong style="font-size:20px">LahmacunTube</strong>' +
            '</div>' +
            '<h2 style="margin:0 0 16px;font-size:18px;font-weight:500;text-align:center">' + (isSignup ? "Hesap oluştur" : "Giriş yap") + '</h2>' +
            '<form id="auth-form">' +
              '<div class="field"><label>Kullanıcı adı</label><input id="auth-username" required minlength="3" maxlength="24" placeholder="gekdake veya kullaniciadi"></div>' +
              (isSignup ? '<div class="field"><label>Görünen ad</label><input id="auth-display" required placeholder="Kanal adı"></div>' : '') +
              '<div class="field"><label>Şifre</label><input id="auth-pass" type="password" required minlength="4" placeholder="••••••••"></div>' +
              '<div id="auth-err" style="color:#d93025;font-size:13px;margin-bottom:10px"></div>' +
              '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:16px">' +
                '<button type="button" class="btn-text" data-open-modal="' + (isSignup ? "login" : "signup") + '">' +
                  (isSignup ? "Zaten hesabım var" : "Hesap oluştur") +
                '</button>' +
                '<button type="submit" class="btn-blue">' + (isSignup ? "Kayıt ol" : "Giriş yap") + '</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>';
      bindCommonEvents(slot);
      bindModalEvents(slot);
      return;
    }

    if (modalMode === "upload") {
      if (!uploadState) {
        slot.innerHTML =
          '<div class="modal-backdrop" data-close-modal>' +
            '<div class="modal-card studio-upload" onclick="event.stopPropagation()">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid var(--divider)">' +
                '<div style="display:flex;align-items:center;gap:12px">' +
                  '<strong style="font-size:18px;font-weight:500">' + (uploadPresetShort ? "Shorts Videosu Yükle" : "Video Yükle") + '</strong>' +
                  '<div style="display:flex;gap:6px">' +
                    '<button type="button" class="' + (!uploadPresetShort ? 'btn-blue' : 'btn-text') + '" style="height:30px;font-size:12px" id="tab-up-normal">Normal Video (8K 240fps)</button>' +
                    '<button type="button" class="' + (uploadPresetShort ? 'btn-red' : 'btn-text') + '" style="height:30px;font-size:12px" id="tab-up-short">Shorts Videosu (9:16)</button>' +
                  '</div>' +
                '</div>' +
                '<button class="btn-text" data-close-modal>Kapat</button>' +
              '</div>' +
              '<div class="up-dropzone" id="up-dropzone">' +
                '<button type="button" class="up-circle" id="up-pick-btn">' + ICONS.uploadArrow + '</button>' +
                '<div style="font-size:16px;font-weight:500;margin-bottom:6px">' +
                  (uploadPresetShort ? "Shorts video dosyasını sürükleyip bırakın" : "Video dosyalarını sürükleyip bırakın") +
                '</div>' +
                '<div style="font-size:13px;color:var(--text-2);margin-bottom:20px">MP4, WebM, MOV veya MKV · 8K 240fps Ultra HD destekli</div>' +
                '<button type="button" class="btn-blue" id="up-pick-btn2">Dosya Seç</button>' +
                '<input type="file" id="up-hidden-file" accept="video/*" style="display:none">' +
              '</div>' +
            '</div>' +
          '</div>';
      } else {
        const us = uploadState;
        slot.innerHTML =
          '<div class="modal-backdrop" data-close-modal>' +
            '<div class="modal-card studio-upload" onclick="event.stopPropagation()">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;padding:14px 20px;border-bottom:1px solid var(--divider)">' +
                '<strong style="font-size:18px;font-weight:500">' + esc(us.title || "Video Ayrıntıları") + '</strong>' +
                '<span style="font-size:12px;color:#2ba640;font-weight:600">✓ 8K 240fps İşleme Hazır (100%)</span>' +
              '</div>' +
              '<form id="studio-publish-form" style="padding:20px;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:20px">' +
                '<div>' +
                  '<div class="field"><label>Başlık (Zorunlu)</label><input id="sp-title" required maxlength="100" value="' + esc(us.title) + '"></div>' +
                  '<div class="field"><label>Açıklama</label><textarea id="sp-desc" rows="3" placeholder="İzleyicilere videonuzdan bahsedin">' + esc(us.desc) + '</textarea></div>' +
                  '<div class="field">' +
                    '<label>Küçük Resim Seçin (Otomatik Kareler veya Özel Görsel)</label>' +
                    '<div class="thumb-pick-grid">' +
                      us.frames.map((fr, idx) =>
                        '<button type="button" class="thumb-option' + (us.selectedThumb === fr ? ' selected' : '') + '" data-pick-thumb="' + idx + '">' +
                          '<img src="' + esc(fr) + '" alt="">' +
                        '</button>'
                      ).join("") +
                      '<label class="thumb-option" style="display:grid;place-items:center;background:var(--bg-hover);color:var(--text-2);font-size:11px;text-align:center;padding:4px">' +
                        '<span>+ Özel Kapak Seç</span>' +
                        '<input type="file" id="sp-custom-thumb" accept="image/*" style="display:none">' +
                      '</label>' +
                    '</div>' +
                  '</div>' +
                  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' +
                    '<div class="field"><label>Yayın Türü</label>' +
                      '<select id="sp-short">' +
                        '<option value="0"' + (!us.isShort ? ' selected' : '') + '>Normal Video (16:9)</option>' +
                        '<option value="1"' + (us.isShort ? ' selected' : '') + '>Shorts Videosu (9:16 Dikey)</option>' +
                      '</select>' +
                    '</div>' +
                    '<div class="field"><label>Çözünürlük & Kare Hızı</label>' +
                      '<select id="sp-quality">' +
                        '<option value="8K 240FPS">8K Ultra HD (4320p · 240fps)</option>' +
                        '<option value="4K 240FPS">4K UHD (2160p · 240fps)</option>' +
                        '<option value="1080p60 HD">1080p60 Full HD</option>' +
                      '</select>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div>' +
                  '<div style="background:#000;border-radius:4px;overflow:hidden;' + (us.isShort ? 'aspect-ratio:9/16;max-height:290px;margin:0 auto' : 'aspect-ratio:16/9') + '">' +
                    '<video src="' + esc(us.blobUrl) + '" controls muted playsinline style="width:100%;height:100%;object-fit:cover"></video>' +
                  '</div>' +
                  '<div style="margin-top:10px;padding:10px;background:var(--bg-page);border-radius:3px;font-size:12px;color:var(--text-2)">' +
                    '<div><b>Dosya:</b> ' + esc(us.file.name) + '</div>' +
                    '<div style="margin-top:4px"><b>Boyut:</b> ' + (us.file.size / 1048576).toFixed(1) + ' MB · ' + esc(formatDuration(us.duration)) + '</div>' +
                    '<div style="margin-top:4px"><b>Kaynak:</b> ' + us.width + '×' + us.height + '</div>' +
                  '</div>' +
                  '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:18px">' +
                    '<button type="button" class="btn-text" data-close-modal>İptal</button>' +
                    '<button type="submit" class="btn-blue">Yayınla</button>' +
                  '</div>' +
                '</div>' +
              '</form>' +
            '</div>' +
          '</div>';
      }
      bindModalEvents(slot);
    }
  }

  function bindModalEvents(slot) {
    slot.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        modalMode = null;
        uploadState = null;
        deletingCommentId = null;
        deletingVideoId = null;
        editingVideoId = null;
        shortsCommentsVideoId = null;
        renderModalSlot();
      });
    });

    slot.querySelector("#btn-confirm-del-vid")?.addEventListener("click", () => {
      const vid = deletingVideoId;
      if (vid) {
        local.deletedVideos[vid] = true;
        local.localVideos = local.localVideos.filter((v) => v.id !== vid);
        deletingVideoId = null;
        saveLocal();
        showToast("Video kalıcı olarak silindi");
        renderModalSlot();
        const { path, query } = currentRoute();
        if (path === "/watch" || query.get("v") === vid) navigate("/");
        else renderMainSlot();
      }
    });

    slot.querySelector("#edit-vid-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const vid = editingVideoId;
      if (!vid) return;
      const title = slot.querySelector("#ev-title").value.trim();
      const desc = slot.querySelector("#ev-desc").value.trim();
      const isShort = slot.querySelector("#ev-short").value === "1";
      local.videoEdits[vid] = { ...(local.videoEdits[vid] || {}), title, description: desc };
      local.shortOverrides[vid] = isShort;
      editingVideoId = null;
      saveLocal();
      showToast("Video bilgileri güncellendi");
      renderModalSlot();
      refreshUIWithoutPlayerReset();
    });

    slot.querySelectorAll("[data-confirm-del]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-confirm-del");
        local.deletedComments[cid] = true;
        deletingCommentId = null;
        saveLocal();
        showToast("Yorum silindi");
        renderModalSlot();
        refreshUIWithoutPlayerReset();
      });
    });

    // Auth form
    slot.querySelector("#auth-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const rawUser = slot.querySelector("#auth-username").value.trim();
      const handle = rawUser.toLowerCase().replace(/[^a-z0-9_.]/g, "");
      const pass = slot.querySelector("#auth-pass").value;
      const errEl = slot.querySelector("#auth-err");
      if (!handle) { errEl.textContent = "Geçerli bir kullanıcı adı girin."; return; }
      if (local.bannedHandles[handle] && !isUserFounder(handle)) {
        errEl.textContent = "Bu hesap yönetici tarafından yasaklandı (banlandı).";
        return;
      }

      const founder = isUserFounder(handle);
      const gekdakeCloud = (cloud.channels || []).find((c) => c.handle.toLowerCase() === "gekdake");
      const flags = effectiveUserFlags(handle, founder, founder);

      if (modalMode === "signup") {
        const existing = local.users.find((u) => u.handle.toLowerCase() === handle);
        if (existing) { errEl.textContent = "Bu kullanıcı adı zaten alınmış."; return; }
        const disp = founder ? "Gekdake" : (slot.querySelector("#auth-display")?.value.trim() || rawUser);
        const newUser = {
          id: crypto.randomUUID(),
          channelId: founder && gekdakeCloud ? gekdakeCloud.id : crypto.randomUUID(),
          handle,
          displayName: disp,
          password: pass,
          avatarUrl: founder && gekdakeCloud ? gekdakeCloud.avatarUrl : null,
          verified: flags.verified,
          isAdmin: flags.isAdmin,
          isFounder: flags.isFounder
        };
        local.users.push(newUser);
        local.currentUser = newUser;
        modalMode = null;
        saveLocal();
        showToast("Hoş geldin, " + newUser.displayName + "!");
        refreshUIWithoutPlayerReset();
      } else {
        let found = local.users.find((u) => u.handle.toLowerCase() === handle && u.password === pass);
        if (!found && founder) {
          const anyGek = local.users.find((u) => u.handle.toLowerCase() === "gekdake");
          if (!anyGek) {
            found = {
              id: crypto.randomUUID(),
              channelId: gekdakeCloud ? gekdakeCloud.id : crypto.randomUUID(),
              handle: "gekdake",
              displayName: "Gekdake",
              password: pass,
              avatarUrl: gekdakeCloud ? gekdakeCloud.avatarUrl : null,
              verified: true,
              isAdmin: true,
              isFounder: true
            };
            local.users.push(found);
          }
        }
        if (!found) { errEl.textContent = "Kullanıcı adı veya şifre hatalı."; return; }
        Object.assign(found, flags);
        local.currentUser = found;
        modalMode = null;
        saveLocal();
        showToast("Giriş yapıldı: " + found.displayName);
        refreshUIWithoutPlayerReset();
      }
    });

    // Pro Uploader events
    slot.querySelector("#tab-up-normal")?.addEventListener("click", () => { uploadPresetShort = false; renderModalSlot(); });
    slot.querySelector("#tab-up-short")?.addEventListener("click", () => { uploadPresetShort = true; renderModalSlot(); });
    const fileInp = slot.querySelector("#up-hidden-file");
    slot.querySelector("#up-pick-btn")?.addEventListener("click", () => fileInp?.click());
    slot.querySelector("#up-pick-btn2")?.addEventListener("click", () => fileInp?.click());
    fileInp?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (f) void beginUploadFile(f);
    });
    const dz = slot.querySelector("#up-dropzone");
    dz?.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag"); });
    dz?.addEventListener("dragleave", () => dz.classList.remove("drag"));
    dz?.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("drag");
      const f = e.dataTransfer?.files?.[0];
      if (f) void beginUploadFile(f);
    });

    slot.querySelectorAll("[data-pick-thumb]").forEach((b) => {
      b.addEventListener("click", () => {
        if (!uploadState) return;
        uploadState.title = slot.querySelector("#sp-title")?.value || uploadState.title;
        uploadState.desc = slot.querySelector("#sp-desc")?.value || uploadState.desc;
        const idx = Number(b.getAttribute("data-pick-thumb"));
        uploadState.selectedThumb = uploadState.frames[idx] || uploadState.selectedThumb;
        renderModalSlot();
      });
    });
    slot.querySelector("#sp-custom-thumb")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (!f || !uploadState) return;
      uploadState.title = slot.querySelector("#sp-title")?.value || uploadState.title;
      uploadState.desc = slot.querySelector("#sp-desc")?.value || uploadState.desc;
      const r = new FileReader();
      r.onload = () => {
        uploadState.selectedThumb = String(r.result);
        uploadState.frames.unshift(uploadState.selectedThumb);
        renderModalSlot();
      };
      r.readAsDataURL(f);
    });
    slot.querySelector("#sp-short")?.addEventListener("change", (e) => {
      if (!uploadState) return;
      uploadState.title = slot.querySelector("#sp-title")?.value || uploadState.title;
      uploadState.desc = slot.querySelector("#sp-desc")?.value || uploadState.desc;
      uploadState.isShort = e.target.value === "1";
      renderModalSlot();
    });

    slot.querySelector("#studio-publish-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const me = local.currentUser;
      const us = uploadState;
      if (!me || !us) return;
      const title = slot.querySelector("#sp-title").value.trim();
      const desc = slot.querySelector("#sp-desc").value.trim();
      const isShort = slot.querySelector("#sp-short").value === "1";
      const qualityTag = slot.querySelector("#sp-quality").value;

      const vid = crypto.randomUUID();
      const idbKey = "vid-" + vid;
      await saveBlob(idbKey, us.file);
      blobUrlCache[idbKey] = us.blobUrl;

      local.localVideos.unshift({
        id: vid,
        channelId: me.channelId,
        channelHandle: me.handle,
        channelName: me.displayName,
        channelAvatarUrl: me.avatarUrl || null,
        channelVerified: Boolean(me.verified),
        title,
        description: desc,
        durationS: us.duration || null,
        views: 0,
        likes: 0,
        dislikes: 0,
        commentCount: 0,
        isShort,
        qualityTag,
        publishedAt: new Date().toISOString(),
        thumbnailUrl: us.selectedThumb,
        videoUrl: us.blobUrl,
        idbVideoKey: idbKey
      });
      modalMode = null;
      uploadState = null;
      saveLocal();
      renderModalSlot();
      showToast(isShort ? "Shorts videosu yayınlandı!" : "Video 8K 240fps desteğiyle yayınlandı!");
      navigate(isShort ? "/shorts?v=" + vid : "/watch?v=" + vid);
    });
  }

  // ---------------- Shared Interactive Event Binding ----------------

  function refreshUIWithoutPlayerReset() {
    renderTopBarSlot();
    renderGuideSlot();
    renderModalSlot();
    const { path, query } = currentRoute();
    if (isWatchRoute(path, query) && mountedWatchVideoId && document.getElementById("watch-player-host")) {
      refreshWatchPanels(mountedWatchVideoId);
    } else if (isShortsRoute(path) && document.getElementById("shorts-stage")) {
      refreshShortsControls();
    } else {
      renderMainSlot();
    }
  }

  function bindCommonEvents(scope) {
    scope.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const to = el.getAttribute("data-nav");
        if (to) navigate(to);
      });
    });

    scope.querySelectorAll("[data-toggle-menu]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = el.getAttribute("data-toggle-menu");
        openMenuId = openMenuId === id ? null : id;
        refreshUIWithoutPlayerReset();
      });
    });

    scope.querySelectorAll("[data-up-mode]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        openUploadModal(el.getAttribute("data-up-mode") === "short");
      });
    });

    scope.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        modalMode = el.getAttribute("data-open-modal");
        openMenuId = null;
        renderTopBarSlot();
        renderModalSlot();
      });
    });

    scope.querySelectorAll("[data-v-react]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; renderModalSlot(); return; }
        const vid = el.getAttribute("data-vid");
        const kind = el.getAttribute("data-v-react");
        const cur = local.videoReactions[vid] || null;
        const next = cur === kind ? null : kind;
        local.videoReactions[vid] = next;
        lastPopLike = next === "like";
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });

    scope.querySelectorAll("[data-share-vid]").forEach((el) => {
      el.addEventListener("click", () => {
        const vid = el.getAttribute("data-share-vid");
        const url = location.origin + BASE + "/watch?v=" + encodeURIComponent(vid);
        navigator.clipboard?.writeText(url);
        openMenuId = null;
        showToast("Video bağlantısı panoya kopyalandı");
        refreshUIWithoutPlayerReset();
      });
    });

    scope.querySelectorAll("[data-ask-del-vid]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        deletingVideoId = el.getAttribute("data-ask-del-vid");
        openMenuId = null;
        renderModalSlot();
      });
    });

    scope.querySelectorAll("[data-edit-vid]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        editingVideoId = el.getAttribute("data-edit-vid");
        openMenuId = null;
        renderModalSlot();
      });
    });

    scope.querySelectorAll("[data-toggle-short]").forEach((el) => {
      el.addEventListener("click", () => {
        const vid = el.getAttribute("data-toggle-short");
        const v = allVideos(true).find((x) => x.id === vid);
        if (!v) return;
        local.shortOverrides[vid] = !v.isShort;
        saveLocal();
        showToast(local.shortOverrides[vid] ? "Shorts olarak işaretlendi" : "Normal videoya çevrildi");
        renderMainSlot();
      });
    });

    scope.querySelectorAll("[data-short-comments]").forEach((el) => {
      el.addEventListener("click", () => {
        shortsCommentsVideoId = el.getAttribute("data-short-comments");
        renderModalSlot();
      });
    });

    scope.querySelectorAll("[data-sub-ch]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; renderModalSlot(); return; }
        const chId = el.getAttribute("data-sub-ch");
        if (local.subscriptions[chId]) {
          delete local.subscriptions[chId];
          showToast("Abonelikten çıkıldı");
        } else {
          local.subscriptions[chId] = true;
          showToast("Kanala abone olundu");
        }
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });

    // Comments events
    scope.querySelectorAll("[data-c-sort]").forEach((el) => {
      el.addEventListener("click", () => {
        commentSort = el.getAttribute("data-c-sort") || "top";
        openMenuId = null;
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-clear]").forEach((el) => {
      el.addEventListener("click", () => {
        const inp = scope.querySelector("#new-comment-input");
        if (inp) inp.value = "";
      });
    });
    scope.querySelectorAll("[data-c-post]").forEach((el) => {
      el.addEventListener("click", () => {
        const me = local.currentUser;
        if (!me) { modalMode = "login"; renderModalSlot(); return; }
        const vid = el.getAttribute("data-c-post");
        const inp = scope.querySelector("#new-comment-input");
        const body = (inp?.value || "").trim();
        if (!body) { showToast("Önce bir yorum yazın."); return; }
        if (local.blockedWords.some((w) => w && body.toLowerCase().includes(w))) {
          showToast("Yorumunuz yasaklı bir ifade içeriyor.");
          return;
        }
        if (inp) inp.value = "";
        local.localComments.push({
          id: crypto.randomUUID(),
          videoId: vid,
          parentId: null,
          body,
          likes: 0,
          replyCount: 0,
          pinned: false,
          hearted: false,
          createdAt: new Date().toISOString(),
          editedAt: null,
          author: { handle: me.handle, name: me.displayName, avatarUrl: me.avatarUrl || null, verified: Boolean(me.verified) }
        });
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });

    scope.querySelectorAll("[data-c-like]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; renderModalSlot(); return; }
        const cid = el.getAttribute("data-c-like");
        local.commentReactions[cid] = local.commentReactions[cid] === "like" ? null : "like";
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-dislike]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; renderModalSlot(); return; }
        const cid = el.getAttribute("data-c-dislike");
        local.commentReactions[cid] = local.commentReactions[cid] === "dislike" ? null : "dislike";
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-reply]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; renderModalSlot(); return; }
        replyingToId = el.getAttribute("data-c-reply");
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-reply-cancel]").forEach((el) => {
      el.addEventListener("click", () => { replyingToId = null; refreshUIWithoutPlayerReset(); });
    });
    scope.querySelectorAll("[data-c-reply-send]").forEach((el) => {
      el.addEventListener("click", () => {
        const me = local.currentUser;
        if (!me) return;
        const parentId = el.getAttribute("data-c-reply-send");
        const vid = el.getAttribute("data-vid");
        const box = document.getElementById("reply-input-" + replyingToId);
        const body = (box?.value || "").trim();
        if (!body) { showToast("Önce bir yanıt yazın."); return; }
        if (local.blockedWords.some((w) => w && body.toLowerCase().includes(w))) {
          showToast("Yanıtınız yasaklı bir ifade içeriyor.");
          return;
        }
        local.localComments.push({
          id: crypto.randomUUID(),
          videoId: vid,
          parentId,
          body,
          likes: 0,
          replyCount: 0,
          pinned: false,
          hearted: false,
          createdAt: new Date().toISOString(),
          editedAt: null,
          author: { handle: me.handle, name: me.displayName, avatarUrl: me.avatarUrl || null, verified: Boolean(me.verified) }
        });
        openReplies[parentId] = true;
        replyingToId = null;
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-toggle-replies]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-toggle-replies");
        openReplies[cid] = !openReplies[cid];
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-pin]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-pin");
        const vid = shortsCommentsVideoId || currentRoute().query.get("v");
        if (vid) {
          local.pinnedByVideo[vid] = local.pinnedByVideo[vid] === cid ? null : cid;
          openMenuId = null;
          saveLocal();
          showToast(local.pinnedByVideo[vid] ? "Yorum sabitlendi" : "Sabitleme kaldırıldı");
          refreshUIWithoutPlayerReset();
        }
      });
    });
    scope.querySelectorAll("[data-c-heart]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-heart");
        local.heartedComments[cid] = !local.heartedComments[cid];
        openMenuId = null;
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-edit]").forEach((el) => {
      el.addEventListener("click", () => {
        editingCommentId = el.getAttribute("data-c-edit");
        openMenuId = null;
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-edit-cancel]").forEach((el) => {
      el.addEventListener("click", () => { editingCommentId = null; refreshUIWithoutPlayerReset(); });
    });
    scope.querySelectorAll("[data-c-edit-save]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-edit-save");
        const box = document.getElementById("edit-box-" + cid);
        const body = (box?.value || "").trim();
        if (!body) return;
        local.commentEdits[cid] = { body, editedAt: new Date().toISOString() };
        editingCommentId = null;
        saveLocal();
        refreshUIWithoutPlayerReset();
      });
    });
    scope.querySelectorAll("[data-c-del]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        deletingCommentId = el.getAttribute("data-c-del");
        openMenuId = null;
        renderModalSlot();
      });
    });
    scope.querySelectorAll("[data-c-report]").forEach((el) => {
      el.addEventListener("click", () => {
        openMenuId = null;
        showToast("Bildirim alındı.");
        refreshUIWithoutPlayerReset();
      });
    });
  }

  function renderAll() {
    renderTopBarSlot();
    renderGuideSlot();
    renderMainSlot();
    renderModalSlot();
  }

  // Global keyboard shortcuts for Watch player & closing dropdowns WITHOUT resetting player!
  document.addEventListener("click", () => {
    if (openMenuId) {
      openMenuId = null;
      refreshUIWithoutPlayerReset();
    }
  });

  let spaceHoldTimer = null;
  let spaceKeyDown = false;

  window.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || modalMode) return;
    const vid = document.getElementById("ytp-video");
    const host = document.getElementById("watch-player-host");
    if (!vid) return;
    if (e.key === " " && tag !== "button" && tag !== "a") {
      e.preventDefault();
      if (!spaceKeyDown) {
        spaceKeyDown = true;
        spaceHoldTimer = setTimeout(() => {
          spaceHoldTimer = null;
          host?._startHold2x?.();
        }, 220);
      }
      return;
    }
    if (e.key.toLowerCase() === "k") {
      e.preventDefault();
      document.getElementById("ytp-play")?.click();
    } else if (e.key.toLowerCase() === "f") {
      e.preventDefault();
      document.getElementById("ytp-full")?.click();
    } else if (e.key.toLowerCase() === "t") {
      e.preventDefault();
      document.getElementById("ytp-theater")?.click();
    } else if (e.key.toLowerCase() === "m") {
      e.preventDefault();
      document.getElementById("ytp-mute")?.click();
    } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "l") {
      e.preventDefault();
      vid.currentTime = Math.min(vid.duration || 0, vid.currentTime + (e.key === "ArrowRight" ? 5 : 10));
    } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "j") {
      e.preventDefault();
      vid.currentTime = Math.max(0, vid.currentTime - (e.key === "ArrowLeft" ? 5 : 10));
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key !== " " || !spaceKeyDown) return;
    e.preventDefault();
    spaceKeyDown = false;
    const host = document.getElementById("watch-player-host");
    if (spaceHoldTimer) {
      clearTimeout(spaceHoldTimer);
      spaceHoldTimer = null;
      document.getElementById("ytp-play")?.click();
    } else {
      host?._stopHold2x?.();
    }
  });

  window.addEventListener("popstate", () => {
    mountedWatchVideoId = null;
    renderAll();
  });

  async function init() {
    for (const v of local.localVideos || []) {
      if (v.idbVideoKey) {
        const u = await loadBlobUrl(v.idbVideoKey);
        if (u) blobUrlCache[v.idbVideoKey] = u;
      }
    }
    try {
      const r = await fetch(BASE + "/cloud-state.json", { cache: "no-cache" });
      if (r.ok) cloud = await r.json();
    } catch {}
    renderAll();

    // Optional background check of release metadata (never resets active video!)
    try {
      const relRes = await fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
      if (relRes.ok) await relRes.json();
    } catch {}
  }

  init();
})();
`;

const buildVer = Date.now().toString(36);
const htmlTemplate = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
  <meta http-equiv="Pragma" content="no-cache">
  <meta http-equiv="Expires" content="0">
  <title>LahmacunTube</title>
  <meta name="description" content="Türkiye'nin 8K 240fps destekli video ve Shorts paylaşım platformu.">
  <link rel="icon" href="./lahmacun.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap" rel="stylesheet">
  <script>
    try {
      var t = localStorage.getItem("theme");
      if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) {
        document.documentElement.classList.add("dark");
      }
    } catch (e) {}
  </script>
  <link rel="stylesheet" href="/youtube-remake/styles.css?v=${buildVer}">
  <script>
    if (!location.pathname.startsWith("/youtube-remake")) {
      document.write('<link rel="stylesheet" href="/styles.css?v=${buildVer}">');
    }
  </script>
</head>
<body>
  <div id="yt-progress"></div>
  <div id="app"></div>
  <div id="lt-toast" class="toast" style="display:none" role="status"></div>
  <script>
    (function () {
      var s = document.createElement("script");
      s.src = (location.pathname.startsWith("/youtube-remake") ? "/youtube-remake/app.js" : "/app.js") + "?v=${buildVer}";
      document.body.appendChild(s);
    })();
  </script>
</body>
</html>
`;

writeFileSync(join(distDir, "styles.css"), stylesCss.trim() + "\n");
writeFileSync(join(distDir, "app.js"), appJs.trim() + "\n");
writeFileSync(join(distDir, "index.html"), htmlTemplate);
writeFileSync(join(distDir, "404.html"), htmlTemplate);

console.log("[build-github-pages] Built enhanced 8K 240fps + Shorts + Admin pages-dist/ successfully.");
