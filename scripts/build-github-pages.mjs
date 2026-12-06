#!/usr/bin/env node
// Builds the standalone 24/7 GitHub Pages bundle into `pages-dist/` so
// https://ormanabi.github.io/youtube-remake/ stays online permanently even
// when the owner's PC is turned off, while syncing with GitHub Release CDN
// (`media-cdn`) and optional live backend endpoints when online.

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
  --bg-hover: rgba(0, 0, 0, 0.05);
  --bg-active: rgba(0, 0, 0, 0.1);
  --bg-sub: rgba(0, 0, 0, 0.06);
  --text-1: #030303;
  --text-2: #606060;
  --text-3: #909090;
  --icon: #606060;
  --divider: rgba(0, 0, 0, 0.1);
  --input-border: #cccccc;
  --input-bg: #ffffff;
  --search-btn: #f8f8f8;
  --link: #065fd4;
  --red: #cc0000;
  --skeleton: #e5e5e5;
  --menu-shadow: 0 4px 16px rgba(0, 0, 0, 0.16);
}
html.dark {
  --bg-page: #181818;
  --bg-surface: #202020;
  --bg-hover: rgba(255, 255, 255, 0.08);
  --bg-active: rgba(255, 255, 255, 0.14);
  --bg-sub: rgba(255, 255, 255, 0.1);
  --text-1: #ffffff;
  --text-2: #aaaaaa;
  --text-3: #717171;
  --icon: #ffffff;
  --divider: rgba(255, 255, 255, 0.1);
  --input-border: #303030;
  --input-bg: #121212;
  --search-btn: #313131;
  --link: #3ea6ff;
  --red: #cc0000;
  --skeleton: #2c2c2c;
  --menu-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background: var(--bg-page);
  color: var(--text-1);
  font-family: Roboto, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
button, input, textarea, select { font-family: inherit; }
a { color: inherit; text-decoration: none; }

/* TopBar: Full-width edge-to-edge 2019-2020 layout */
.topbar {
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 56px;
  background: var(--bg-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  z-index: 50;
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
}
.icon-btn:hover { background: var(--bg-hover); }
.logo-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px 0 4px;
}
.logo-link img { width: 28px; height: 28px; object-fit: contain; }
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
}
.search-input:focus { border-color: #1c62b9; }
.search-submit {
  width: 64px;
  height: 36px;
  border: 1px solid var(--input-border);
  border-left: none;
  border-radius: 0 2px 2px 0;
  background: var(--search-btn);
  color: var(--text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.search-submit:hover { color: var(--text-1); }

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
}

/* Layout & Guide */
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
  padding: 12px 0;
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
}
.guide-item:hover { background: var(--bg-hover); }
.guide-item.active { background: var(--bg-active); font-weight: 500; }
.guide-item.active svg { color: #ff0000; }
.guide.collapsed .guide-item {
  flex-direction: column;
  gap: 5px;
  height: 68px;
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

/* Feed Grid */
.feed-wrap { padding: 24px; width: 100%; }
.feed-heading { font-size: 20px; font-weight: 500; margin: 0 0 18px; }
.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 28px 16px;
  width: 100%;
}
.vcard { cursor: pointer; display: flex; flex-direction: column; }
.vthumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  overflow: hidden;
}
.vthumb-wrap img {
  width: 100%; height: 100%; object-fit: cover; display: block;
}
.vduration {
  position: absolute;
  right: 4px; bottom: 4px;
  background: rgba(0, 0, 0, 0.82);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  padding: 2px 4px;
  border-radius: 2px;
}
.vmeta { display: flex; gap: 12px; margin-top: 12px; }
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
}
.empty-state img {
  width: 180px;
  height: 180px;
  object-fit: contain;
  margin-bottom: 16px;
}
.empty-state h2 { font-size: 20px; font-weight: 400; margin: 0 0 8px; }
.empty-state p { font-size: 14px; color: var(--text-2); margin: 0; max-width: 420px; }

/* Watch Page */
.watch-wrap {
  max-width: 1700px;
  margin: 0 auto;
  padding: 24px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 402px;
  gap: 24px;
}
.player-box {
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  position: relative;
}
.player-box video { width: 100%; height: 100%; display: block; background: #000; }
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
}
.act-btn:hover { color: var(--text-1); background: var(--bg-hover); }
.act-btn.on { color: var(--link); }
.like-group { position: relative; display: inline-flex; align-items: center; }
.like-ratio {
  position: absolute;
  left: 8px; right: 8px; bottom: -9px;
  height: 2px;
  background: var(--bg-active);
}
.like-ratio > div { height: 100%; background: var(--link); }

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
}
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
}
.btn-blue:disabled { opacity: 0.5; cursor: default; }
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
}
.cbox-input:focus { border-bottom: 2px solid var(--text-1); margin-bottom: -1px; }
.cbox-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }

.citem { display: flex; gap: 16px; margin-top: 16px; }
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
}
.cbtn:hover { color: var(--text-1); background: var(--bg-hover); }
.cbtn.on { color: var(--link); }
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
.upnext-item { display: flex; gap: 8px; margin-bottom: 10px; cursor: pointer; }
.upnext-thumb { position: relative; width: 168px; aspect-ratio: 16 / 9; background: #000; flex-shrink: 0; overflow: hidden; }
.upnext-thumb img { width: 100%; height: 100%; object-fit: cover; }

/* Dropdown Menu & Modal */
.menu-wrap { position: relative; }
.dropdown {
  position: absolute;
  right: 0; top: calc(100% + 4px);
  min-width: 210px;
  background: var(--bg-surface);
  box-shadow: var(--menu-shadow);
  border: 1px solid var(--divider);
  border-radius: 2px;
  padding: 6px 0;
  z-index: 80;
}
.drop-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 38px;
  padding: 0 16px;
  border: none;
  background: transparent;
  color: var(--text-1);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
}
.drop-item:hover { background: var(--bg-hover); }

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: grid;
  place-items: center;
  padding: 16px;
  z-index: 100;
}
.modal-card {
  width: 100%;
  max-width: 440px;
  background: var(--bg-surface);
  border: 1px solid var(--divider);
  border-radius: 4px;
  padding: 24px;
  box-shadow: var(--menu-shadow);
}
.field { margin-bottom: 14px; }
.field label { display: block; font-size: 13px; color: var(--text-2); margin-bottom: 5px; }
.field input, .field textarea, .field select {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--input-border);
  border-radius: 2px;
  background: var(--input-bg);
  color: var(--text-1);
  font-size: 14px;
}

/* Channel Header */
.chan-banner { width: 100%; height: 160px; background: linear-gradient(120deg, #2b2b2b, #444); object-fit: cover; }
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

/* Toast */
.toast {
  position: fixed;
  left: 24px; bottom: 24px;
  background: #323232;
  color: #fff;
  padding: 12px 18px;
  border-radius: 2px;
  font-size: 14px;
  z-index: 120;
  box-shadow: 0 3px 10px rgba(0,0,0,0.3);
}

@media (max-width: 1024px) {
  .watch-wrap { grid-template-columns: 1fr; padding: 12px; }
  .guide { display: none; }
  .guide.mobile-open {
    display: block;
    position: fixed;
    left: 0; top: 56px; bottom: 0;
    z-index: 70;
    box-shadow: var(--menu-shadow);
  }
}
`;

const appJs = `
(function () {
  const BASE = location.pathname.startsWith("/youtube-remake") ? "/youtube-remake" : "";
  const RELEASE_API = "https://api.github.com/repos/ormanabi/youtube-remake/releases/tags/media-cdn";
  const STORAGE_KEY = "lahmacuntube_state_v2";

  const ICONS = {
    menu: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>',
    upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4zM14 13h-3v3H9v-3H6v-2h3V8h2v3h3v2z"/></svg>',
    theme: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>',
    home: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>',
    shorts: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17.77 10.32l-1.2-.5L18 9.06a3.74 3.74 0 0 0-3.5-6.62l-6 2.5a3.74 3.74 0 0 0 .23 6.74l1.2.5L8.5 12.94a3.74 3.74 0 0 0 3.5 6.62l6-2.5a3.74 3.74 0 0 0-.23-6.74zM10 14.65v-5.3L15 12l-5 2.65z"/></svg>',
    trending: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"/></svg>',
    subs: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M20 8H4V6h16v2zm-2-6H6v2h12V2zm4 10v8c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2v-8c0-1.1.9-2 2-2h16c1.1 0 2 .9 2 2zm-6 4l-6-3.27v6.53L16 16z"/></svg>',
    history: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>',
    studio: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 14H7v-4h4v4zm0-6H7V7h4v4zm6 6h-4v-6h4v6zm0-8h-4V7h4v2z"/></svg>',
    thumbUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>',
    thumbDown: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>',
    share: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z"/></svg>',
    verified: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7L6 12.6l1.5-1.5 2.6 2.6 6.4-6.4 1.5 1.5-7.9 7.9z"/></svg>',
    more: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
    pin: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>'
  };

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      currentUser: null,
      users: [],
      localVideos: [],
      localComments: [],
      commentEdits: {},
      deletedComments: {},
      pinnedByVideo: {},
      heartedComments: {},
      videoReactions: {},
      commentReactions: {},
      subscriptions: {},
      history: []
    };
  }

  let local = loadLocal();
  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(local)); } catch {}
  }

  // IndexedDB for offline browser video blobs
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
  let liveApi = null;
  let guideCollapsed = false;
  let mobileGuideOpen = false;
  let commentSort = "top";
  let openMenuId = null;
  let replyingToId = null;
  let editingCommentId = null;
  let openReplies = {};
  let deletingCommentId = null;
  let modalMode = null; // 'login' | 'signup' | 'upload' | null
  let toastTimer = null;
  const blobUrlCache = {};

  function showToast(msg) {
    const el = document.getElementById("lt-toast");
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = "none"; }, 3000);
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
    if (!s || !Number.isFinite(s) || s <= 0) return "";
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

  function allChannels() {
    const byHandle = new Map();
    for (const c of cloud.channels || []) byHandle.set(c.handle.toLowerCase(), { ...c });
    for (const u of local.users || []) {
      const key = u.handle.toLowerCase();
      if (!byHandle.has(key)) {
        byHandle.set(key, {
          id: u.channelId,
          handle: u.handle,
          name: u.displayName,
          description: u.bio || "",
          avatarUrl: u.avatarUrl || null,
          bannerUrl: null,
          verified: Boolean(u.verified),
          isAdmin: Boolean(u.isAdmin),
          subscriberCount: 0,
          videoCount: 0
        });
      } else if (u.avatarUrl) {
        byHandle.get(key).avatarUrl = u.avatarUrl;
      }
    }
    const list = [...byHandle.values()];
    for (const ch of list) {
      const extraSub = local.subscriptions[ch.id] ? 1 : 0;
      ch._subs = (ch.subscriberCount || 0) + extraSub;
    }
    return list;
  }

  function allVideos() {
    const map = new Map();
    for (const v of cloud.videos || []) map.set(v.id, { ...v });
    for (const v of local.localVideos || []) map.set(v.id, { ...v });
    const list = [...map.values()];
    for (const v of list) {
      const rx = local.videoReactions[v.id] || null;
      v._myReaction = rx;
      v._likes = Math.max(0, (v.likes || 0) + (rx === "like" ? 1 : 0));
      v._dislikes = Math.max(0, (v.dislikes || 0) + (rx === "dislike" ? 1 : 0));
      if (v.idbVideoKey && blobUrlCache[v.idbVideoKey]) {
        v.videoUrl = blobUrlCache[v.idbVideoKey];
      }
    }
    list.sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));
    return list;
  }

  function commentsForVideo(videoId) {
    const v = allVideos().find((x) => x.id === videoId);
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
      const edit = local.commentEdits[c.id];
      const rx = local.commentReactions[c.id] || null; // 'like' | 'dislike' | null
      const liked = rx === "like";
      const disliked = rx === "dislike";
      const me = local.currentUser;
      const mine = Boolean(me && c.author && c.author.handle.toLowerCase() === me.handle.toLowerCase());
      const byOwner = Boolean(v && c.author && c.author.handle.toLowerCase() === v.channelHandle.toLowerCase());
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
        hearted
      });
    }
    // Recompute live reply counts
    for (const c of out) {
      if (!c.parentId) {
        c.replyCount = out.filter((r) => r.parentId === c.id).length;
      }
    }
    return out;
  }

  function currentRoute() {
    let p = location.pathname;
    if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length) || "/";
    const q = new URLSearchParams(location.search);
    if (q.get("p")) p = q.get("p");
    return { path: p, query: q };
  }

  function navigate(to) {
    openMenuId = null;
    mobileGuideOpen = false;
    const full = to.startsWith("/") ? BASE + to : BASE + "/" + to;
    history.pushState(null, "", full);
    render();
    window.scrollTo(0, 0);
  }

  function isOwnerOfVideo(v) {
    const me = local.currentUser;
    if (!me || !v) return false;
    return me.isAdmin || me.handle.toLowerCase() === String(v.channelHandle || "").toLowerCase();
  }

  function renderVideoCard(v) {
    const commentsCount = commentsForVideo(v.id).length;
    void commentsCount;
    const dur = formatDuration(v.durationS);
    const thumb = v.thumbnailUrl || (BASE + "/lahmacun.png");
    return (
      '<article class="vcard" data-nav="/watch?v=' + esc(v.id) + '">' +
        '<div class="vthumb-wrap">' +
          '<img src="' + esc(thumb) + '" alt="' + esc(v.title) + '" loading="lazy">' +
          (dur ? '<span class="vduration">' + esc(dur) + '</span>' : '') +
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
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderEmpty(title, hint) {
    return (
      '<div class="empty-state">' +
        '<img src="' + BASE + '/astronaut-empty.png" alt="">' +
        '<h2>' + esc(title) + '</h2>' +
        '<p>' + esc(hint) + '</p>' +
      '</div>'
    );
  }

  function renderCommentItem(c, v, isReply) {
    const me = local.currentUser;
    const owner = isOwnerOfVideo(v);
    const canDelete = Boolean(me && (c.mine || owner));
    const replies = !isReply ? commentsForVideo(v.id).filter((r) => r.parentId === c.id).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)) : [];
    const repliesShown = Boolean(openReplies[c.id]);

    let menuHtml = "";
    if (me && (owner || c.mine || !c.mine)) {
      const mId = "cmenu-" + c.id;
      menuHtml =
        '<div class="menu-wrap">' +
          '<button class="icon-btn" style="width:32px;height:32px" data-toggle-menu="' + esc(mId) + '" aria-label="Yorum işlemleri">' + ICONS.more + '</button>' +
          (openMenuId === mId
            ? '<div class="dropdown">' +
                (owner && !isReply ? '<button class="drop-item" data-c-pin="' + esc(c.id) + '">' + (c.pinned ? "Sabitlemeyi kaldır" : "Sabitle") + '</button>' : '') +
                (owner ? '<button class="drop-item" data-c-heart="' + esc(c.id) + '">' + (c.hearted ? "Kalbi kaldır" : "Kalp bırak") + '</button>' : '') +
                (c.mine ? '<button class="drop-item" data-c-edit="' + esc(c.id) + '">Düzenle</button>' : '') +
                (canDelete ? '<button class="drop-item" data-c-del="' + esc(c.id) + '">Sil</button>' : '') +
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

  function renderWatch(videoId) {
    const list = allVideos();
    const v = list.find((x) => x.id === videoId);
    if (!v) {
      return renderEmpty("Video kullanılamıyor", "Bu video kaldırılmış olabilir veya bağlantı hatalı.");
    }
    // Record history
    local.history = [v.id, ...local.history.filter((id) => id !== v.id)].slice(0, 50);
    saveLocal();

    const ch = allChannels().find((c) => c.handle.toLowerCase() === v.channelHandle.toLowerCase()) || {
      id: v.channelId,
      handle: v.channelHandle,
      name: v.channelName,
      avatarUrl: v.channelAvatarUrl,
      verified: v.channelVerified,
      _subs: 0
    };
    const isSub = Boolean(local.subscriptions[ch.id]);
    const owner = isOwnerOfVideo(v);
    const allC = commentsForVideo(v.id);
    const tops = allC.filter((c) => !c.parentId);
    tops.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (commentSort === "newest") return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return (b.likes - a.likes) || (Date.parse(b.createdAt) - Date.parse(a.createdAt));
    });

    const totalReactions = v._likes + v._dislikes;
    const ratio = owner && totalReactions > 0 ? Math.round((v._likes / totalReactions) * 100) : null;
    const upNext = list.filter((x) => x.id !== v.id).slice(0, 12);
    const me = local.currentUser;

    return (
      '<div class="watch-wrap">' +
        '<div>' +
          '<div class="player-box">' +
            '<video id="main-player" controls autoplay playsinline poster="' + esc(v.thumbnailUrl || "") + '">' +
              '<source src="' + esc(v.videoUrl) + '" type="video/mp4">' +
            '</video>' +
          '</div>' +
          '<h1 class="watch-title">' + esc(v.title) + '</h1>' +
          '<div class="watch-bar">' +
            '<div class="watch-views">' + esc(((v.views || 0) + 1).toLocaleString("tr-TR")) + ' görüntüleme · ' + esc(timeAgoTr(v.publishedAt)) + '</div>' +
            '<div class="watch-actions">' +
              '<div class="like-group">' +
                '<button class="act-btn' + (v._myReaction === "like" ? ' on' : '') + '" data-v-react="like" data-vid="' + esc(v.id) + '" title="' + (v._myReaction === "like" ? "Beğenmekten vazgeç" : "Beğendim") + '">' +
                  ICONS.thumbUp + ' <span>' + esc(v._likes.toLocaleString("tr-TR")) + '</span>' +
                '</button>' +
                '<button class="act-btn' + (v._myReaction === "dislike" ? ' on' : '') + '" data-v-react="dislike" data-vid="' + esc(v.id) + '" title="Beğenmedim">' +
                  ICONS.thumbDown + (owner ? ' <span>' + esc(v._dislikes.toLocaleString("tr-TR")) + '</span>' : '') +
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
            (owner
              ? '<button class="btn-blue" data-nav="/studio">Videoyu düzenle</button>'
              : '<button class="sub-btn' + (isSub ? ' subscribed' : '') + '" data-sub-ch="' + esc(ch.id) + '">' +
                  (isSub ? "Abone olundu" : "Abone ol") +
                '</button>'
            ) +
          '</div>' +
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
          '</section>' +
        '</div>' +
        '<aside>' +
          '<h3 style="font-size:15px;font-weight:500;margin:0 0 12px">Sıradaki videolar</h3>' +
          (upNext.length > 0
            ? upNext.map((u) =>
                '<div class="upnext-item" data-nav="/watch?v=' + esc(u.id) + '">' +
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
          ) +
        '</aside>' +
      '</div>'
    );
  }

  function renderChannel(handleRaw) {
    const clean = handleRaw.replace(/^@/, "").toLowerCase();
    const ch = allChannels().find((c) => c.handle.toLowerCase() === clean);
    if (!ch) return renderEmpty("Kanal bulunamadı", "Aradığınız kanal mevcut değil.");
    const vids = allVideos().filter((v) => v.channelHandle.toLowerCase() === clean);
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
            '</h1>' +
            '<div style="font-size:14px;color:var(--text-2);margin-top:4px">@' + esc(ch.handle) + ' · ' + esc((ch._subs || 0).toLocaleString("tr-TR")) + ' abone · ' + vids.length + ' video</div>' +
            (ch.description ? '<p style="font-size:13px;color:var(--text-2);margin:8px 0 0">' + esc(ch.description) + '</p>' : '') +
          '</div>' +
          (isMine
            ? '<div style="display:flex;gap:8px">' +
                '<label class="btn-blue" style="display:inline-flex;align-items:center;cursor:pointer">Profil fotoğrafı seç<input type="file" id="avatar-file-input" accept="image/*" style="display:none"></label>' +
                '<button class="btn-text" data-open-modal="upload">Video yükle</button>' +
              '</div>'
            : '<button class="sub-btn' + (isSub ? ' subscribed' : '') + '" data-sub-ch="' + esc(ch.id) + '">' + (isSub ? "Abone olundu" : "Abone ol") + '</button>'
          ) +
        '</div>' +
        '<div class="chan-tabs"><button class="chan-tab active">Videolar</button></div>' +
        '<div class="feed-wrap">' +
          (vids.length > 0
            ? '<div class="video-grid">' + vids.map(renderVideoCard).join("") + '</div>'
            : renderEmpty("Bu kanalda henüz video yok", "Yüklenen herkese açık videolar burada görünür.")
          ) +
        '</div>' +
      '</div>'
    );
  }

  function renderStudio() {
    const me = local.currentUser;
    if (!me) return renderEmpty("Stüdyo için giriş yapın", "Videolarınızı ve yorumlarınızı yönetmek için hesabınıza giriş yapın.");
    const myVids = allVideos().filter((v) => me.isAdmin || v.channelHandle.toLowerCase() === me.handle.toLowerCase());
    return (
      '<div class="feed-wrap">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px">' +
          '<h1 class="feed-heading" style="margin:0">Kanal içeriği ve Stüdyo</h1>' +
          '<button class="btn-blue" data-open-modal="upload">Video yükle</button>' +
        '</div>' +
        (myVids.length > 0
          ? '<div class="video-grid">' + myVids.map(renderVideoCard).join("") + '</div>'
          : renderEmpty("Henüz video yüklemediniz", "Sağ üstteki Video Yükle düğmesiyle ilk videonuzu paylaşın.")
        ) +
      '</div>'
    );
  }

  function renderMain() {
    const { path, query } = currentRoute();
    const vids = allVideos();

    if (path === "/watch" || query.get("v")) {
      return renderWatch(query.get("v") || "");
    }
    if (path.startsWith("/@")) {
      return renderChannel(decodeURIComponent(path.slice(1)));
    }
    if (path === "/shorts") {
      const shorts = vids.filter((v) => v.isShort);
      return shorts.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">Shorts</h1><div class="video-grid">' + shorts.map(renderVideoCard).join("") + '</div></div>'
        : renderEmpty("Henüz Shorts videosu yok", "60 saniye veya daha kısa dikey videolar yüklendiğinde burada görünür.");
    }
    if (path === "/trending") {
      const sorted = [...vids].sort((a, b) => (b.views || 0) - (a.views || 0));
      return sorted.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">Trendler</h1><div class="video-grid">' + sorted.map(renderVideoCard).join("") + '</div></div>'
        : renderEmpty("Trendlerde henüz video yok", "Videolar izlendikçe burada sıralanır.");
    }
    if (path === "/subscriptions") {
      const subIds = new Set(Object.keys(local.subscriptions).filter((k) => local.subscriptions[k]));
      const subVids = vids.filter((v) => subIds.has(v.channelId));
      return subVids.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">Abonelikler</h1><div class="video-grid">' + subVids.map(renderVideoCard).join("") + '</div></div>'
        : renderEmpty("Abonelik akışınız boş", "Abone olduğunuz kanalların yeni videoları burada görünür.");
    }
    if (path === "/history") {
      const histVids = local.history.map((id) => vids.find((v) => v.id === id)).filter(Boolean);
      return histVids.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">İzleme geçmişi</h1><div class="video-grid">' + histVids.map(renderVideoCard).join("") + '</div></div>'
        : renderEmpty("İzleme geçmişi boş", "İzlediğiniz videolar burada listelenir.");
    }
    if (path === "/results") {
      const q = (query.get("search_query") || "").trim().toLowerCase();
      const hits = vids.filter((v) => v.title.toLowerCase().includes(q) || (v.description || "").toLowerCase().includes(q) || v.channelName.toLowerCase().includes(q));
      return hits.length > 0
        ? '<div class="feed-wrap"><h1 class="feed-heading">"' + esc(query.get("search_query") || "") + '" için arama sonuçları</h1><div class="video-grid">' + hits.map(renderVideoCard).join("") + '</div></div>'
        : renderEmpty("Sonuç bulunamadı", "Farklı anahtar kelimelerle tekrar aramayı deneyin.");
    }
    if (path === "/studio" || path === "/upload") {
      return renderStudio();
    }

    return vids.length > 0
      ? '<div class="feed-wrap"><div class="video-grid">' + vids.map(renderVideoCard).join("") + '</div></div>'
      : renderEmpty("Burada henüz bir şey yok", "Herkese açık videolar yüklendikten sonra burada görünür.");
  }

  function renderModal() {
    if (deletingCommentId) {
      return (
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<h2 style="margin:0 0 10px;font-size:18px;font-weight:500">Yorumu sil</h2>' +
            '<p style="margin:0 0 20px;font-size:14px;color:var(--text-2)">Yorumunuz kalıcı olarak silinsin mi?</p>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px">' +
              '<button class="btn-text" data-cancel-del>İptal</button>' +
              '<button class="btn-blue" data-confirm-del="' + esc(deletingCommentId) + '">Sil</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }
    if (!modalMode) return "";
    if (modalMode === "login" || modalMode === "signup") {
      const isSignup = modalMode === "signup";
      return (
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<div style="display:flex;align-items:center;gap:8px;justify-content:center;margin-bottom:14px">' +
              '<img src="' + BASE + '/lahmacun.png" width="32" height="32" alt="">' +
              '<strong style="font-size:20px">LahmacunTube</strong>' +
            '</div>' +
            '<h2 style="margin:0 0 16px;font-size:18px;font-weight:500;text-align:center">' + (isSignup ? "Hesap oluştur" : "Giriş yap") + '</h2>' +
            '<form id="auth-form">' +
              '<div class="field"><label>Kullanıcı adı</label><input id="auth-username" required minlength="3" maxlength="24" placeholder="kullaniciadi"></div>' +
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
        '</div>'
      );
    }
    if (modalMode === "upload") {
      return (
        '<div class="modal-backdrop" data-close-modal>' +
          '<div class="modal-card" onclick="event.stopPropagation()">' +
            '<h2 style="margin:0 0 16px;font-size:18px;font-weight:500">Video yükle</h2>' +
            '<form id="upload-form">' +
              '<div class="field"><label>Video dosyası (MP4 / WebM)</label><input id="up-file" type="file" accept="video/*" required></div>' +
              '<div class="field"><label>Başlık</label><input id="up-title" required maxlength="100" placeholder="Videonuzun başlığı"></div>' +
              '<div class="field"><label>Açıklama</label><textarea id="up-desc" rows="3" placeholder="İzleyicilere videonuzdan bahsedin"></textarea></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">' +
                '<button type="button" class="btn-text" data-close-modal>İptal</button>' +
                '<button type="submit" class="btn-blue">Yayınla</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>'
      );
    }
    return "";
  }

  function render() {
    const root = document.getElementById("app");
    if (!root) return;
    const { path, query } = currentRoute();
    const me = local.currentUser;
    const subsChannels = allChannels().filter((c) => local.subscriptions[c.id]);

    root.innerHTML =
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
          '<button class="icon-btn" title="Video yükle" data-action-upload>' + ICONS.upload + '</button>' +
          '<button class="icon-btn" title="Görünümü değiştir" id="btn-theme">' + ICONS.theme + '</button>' +
          (me
            ? '<div class="menu-wrap">' +
                '<button class="icon-btn" style="padding:0" data-toggle-menu="user-menu">' + renderAvatar(me.displayName, me.avatarUrl, 32) + '</button>' +
                (openMenuId === "user-menu"
                  ? '<div class="dropdown">' +
                      '<div style="padding:10px 16px;border-bottom:1px solid var(--divider)">' +
                        '<div style="font-weight:500;display:flex;align-items:center;gap:4px">' + esc(me.displayName) + (me.verified ? '<span class="vbadge">' + ICONS.verified + '</span>' : '') + '</div>' +
                        '<div style="font-size:12px;color:var(--text-2)">@' + esc(me.handle) + (me.isAdmin ? ' · Yönetici' : '') + '</div>' +
                      '</div>' +
                      '<button class="drop-item" data-nav="/@' + esc(me.handle) + '">Kanalınız</button>' +
                      '<button class="drop-item" data-nav="/studio">LahmacunTube Stüdyo</button>' +
                      '<button class="drop-item" data-open-modal="upload">Video yükle</button>' +
                      '<button class="drop-item" id="btn-logout">Çıkış yap</button>' +
                    '</div>'
                  : '') +
              '</div>'
            : '<button class="signin-btn" data-open-modal="login">' + ICONS.user + ' <span>Giriş yap</span></button>'
          ) +
        '</div>' +
      '</header>' +
      '<div class="app-shell">' +
        '<nav class="guide' + (guideCollapsed ? ' collapsed' : '') + (mobileGuideOpen ? ' mobile-open' : '') + '">' +
          '<div class="guide-sec">' +
            '<button class="guide-item' + (path === "/" && !query.get("v") ? ' active' : '') + '" data-nav="/">' + ICONS.home + '<span>Ana Sayfa</span></button>' +
            '<button class="guide-item' + (path === "/shorts" ? ' active' : '') + '" data-nav="/shorts">' + ICONS.shorts + '<span>Shorts</span></button>' +
            '<button class="guide-item' + (path === "/trending" ? ' active' : '') + '" data-nav="/trending">' + ICONS.trending + '<span>Trendler</span></button>' +
            '<button class="guide-item' + (path === "/subscriptions" ? ' active' : '') + '" data-nav="/subscriptions">' + ICONS.subs + '<span>Abonelikler</span></button>' +
          '</div>' +
          '<div class="guide-sec">' +
            '<button class="guide-item' + (path === "/history" ? ' active' : '') + '" data-nav="/history">' + ICONS.history + '<span>Geçmiş</span></button>' +
            '<button class="guide-item' + (path === "/studio" ? ' active' : '') + '" data-nav="/studio">' + ICONS.studio + '<span>Stüdyo</span></button>' +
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
        '</nav>' +
        '<main class="main-area">' + renderMain() + '</main>' +
      '</div>' +
      renderModal();

    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btn-guide")?.addEventListener("click", () => {
      if (window.innerWidth <= 1024) mobileGuideOpen = !mobileGuideOpen;
      else guideCollapsed = !guideCollapsed;
      render();
    });
    document.getElementById("btn-theme")?.addEventListener("click", () => {
      const dark = document.documentElement.classList.toggle("dark");
      try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
    });
    document.getElementById("search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("search-q")?.value.trim() || "";
      navigate(q ? "/results?search_query=" + encodeURIComponent(q) : "/");
    });
    document.getElementById("btn-logout")?.addEventListener("click", () => {
      local.currentUser = null;
      openMenuId = null;
      saveLocal();
      showToast("Çıkış yapıldı");
      render();
    });

    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const to = el.getAttribute("data-nav");
        if (to) navigate(to);
      });
    });

    document.querySelectorAll("[data-toggle-menu]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = el.getAttribute("data-toggle-menu");
        openMenuId = openMenuId === id ? null : id;
        render();
      });
    });

    document.querySelectorAll("[data-action-upload]").forEach((el) => {
      el.addEventListener("click", () => {
        modalMode = local.currentUser ? "upload" : "login";
        render();
      });
    });

    document.querySelectorAll("[data-open-modal]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        modalMode = el.getAttribute("data-open-modal");
        openMenuId = null;
        render();
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((el) => {
      el.addEventListener("click", () => {
        modalMode = null;
        deletingCommentId = null;
        render();
      });
    });

    // Video Like / Dislike (mutually exclusive & persistent)
    document.querySelectorAll("[data-v-react]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; render(); return; }
        const vid = el.getAttribute("data-vid");
        const kind = el.getAttribute("data-v-react");
        const cur = local.videoReactions[vid] || null;
        local.videoReactions[vid] = cur === kind ? null : kind;
        saveLocal();
        render();
      });
    });

    // Share
    document.querySelectorAll("[data-share-vid]").forEach((el) => {
      el.addEventListener("click", () => {
        const vid = el.getAttribute("data-share-vid");
        const url = location.origin + BASE + "/watch?v=" + encodeURIComponent(vid);
        navigator.clipboard?.writeText(url);
        showToast("Video bağlantısı panoya kopyalandı");
      });
    });

    // Subscribe
    document.querySelectorAll("[data-sub-ch]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; render(); return; }
        const chId = el.getAttribute("data-sub-ch");
        if (local.subscriptions[chId]) {
          delete local.subscriptions[chId];
          showToast("Abonelikten çıkıldı");
        } else {
          local.subscriptions[chId] = true;
          showToast("Kanala abone olundu");
        }
        saveLocal();
        render();
      });
    });

    // Comments Sort
    document.querySelectorAll("[data-c-sort]").forEach((el) => {
      el.addEventListener("click", () => {
        commentSort = el.getAttribute("data-c-sort") || "top";
        openMenuId = null;
        render();
      });
    });

    // New Comment
    document.querySelectorAll("[data-c-clear]").forEach((el) => {
      el.addEventListener("click", () => {
        const inp = document.getElementById("new-comment-input");
        if (inp) inp.value = "";
      });
    });
    document.querySelectorAll("[data-c-post]").forEach((el) => {
      el.addEventListener("click", () => {
        const me = local.currentUser;
        if (!me) { modalMode = "login"; render(); return; }
        const vid = el.getAttribute("data-c-post");
        const inp = document.getElementById("new-comment-input");
        const body = (inp?.value || "").trim();
        if (!body) { showToast("Önce bir yorum yazın."); return; }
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
        render();
      });
    });

    // Comment Like & Dislike (strictly mutually exclusive!)
    document.querySelectorAll("[data-c-like]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; render(); return; }
        const cid = el.getAttribute("data-c-like");
        local.commentReactions[cid] = local.commentReactions[cid] === "like" ? null : "like";
        saveLocal();
        render();
      });
    });
    document.querySelectorAll("[data-c-dislike]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; render(); return; }
        const cid = el.getAttribute("data-c-dislike");
        local.commentReactions[cid] = local.commentReactions[cid] === "dislike" ? null : "dislike";
        saveLocal();
        render();
      });
    });

    // Comment Reply
    document.querySelectorAll("[data-c-reply]").forEach((el) => {
      el.addEventListener("click", () => {
        if (!local.currentUser) { modalMode = "login"; render(); return; }
        replyingToId = el.getAttribute("data-c-reply");
        render();
      });
    });
    document.querySelectorAll("[data-c-reply-cancel]").forEach((el) => {
      el.addEventListener("click", () => { replyingToId = null; render(); });
    });
    document.querySelectorAll("[data-c-reply-send]").forEach((el) => {
      el.addEventListener("click", () => {
        const me = local.currentUser;
        if (!me) return;
        const parentId = el.getAttribute("data-c-reply-send");
        const vid = el.getAttribute("data-vid");
        const box = document.getElementById("reply-input-" + replyingToId);
        const body = (box?.value || "").trim();
        if (!body) { showToast("Önce bir yanıt yazın."); return; }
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
        render();
      });
    });

    document.querySelectorAll("[data-toggle-replies]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-toggle-replies");
        openReplies[cid] = !openReplies[cid];
        render();
      });
    });

    // Pin, Heart, Edit, Delete, Report
    document.querySelectorAll("[data-c-pin]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-pin");
        const { query } = currentRoute();
        const vid = query.get("v");
        if (vid) {
          local.pinnedByVideo[vid] = local.pinnedByVideo[vid] === cid ? null : cid;
          openMenuId = null;
          saveLocal();
          showToast(local.pinnedByVideo[vid] ? "Yorum sabitlendi" : "Sabitleme kaldırıldı");
          render();
        }
      });
    });
    document.querySelectorAll("[data-c-heart]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-heart");
        local.heartedComments[cid] = !local.heartedComments[cid];
        openMenuId = null;
        saveLocal();
        render();
      });
    });
    document.querySelectorAll("[data-c-edit]").forEach((el) => {
      el.addEventListener("click", () => {
        editingCommentId = el.getAttribute("data-c-edit");
        openMenuId = null;
        render();
      });
    });
    document.querySelectorAll("[data-c-edit-cancel]").forEach((el) => {
      el.addEventListener("click", () => { editingCommentId = null; render(); });
    });
    document.querySelectorAll("[data-c-edit-save]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-c-edit-save");
        const box = document.getElementById("edit-box-" + cid);
        const body = (box?.value || "").trim();
        if (!body) return;
        local.commentEdits[cid] = { body, editedAt: new Date().toISOString() };
        editingCommentId = null;
        saveLocal();
        render();
      });
    });
    document.querySelectorAll("[data-c-del]").forEach((el) => {
      el.addEventListener("click", () => {
        deletingCommentId = el.getAttribute("data-c-del");
        openMenuId = null;
        render();
      });
    });
    document.querySelectorAll("[data-cancel-del]").forEach((el) => {
      el.addEventListener("click", () => { deletingCommentId = null; render(); });
    });
    document.querySelectorAll("[data-confirm-del]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-confirm-del");
        local.deletedComments[cid] = true;
        deletingCommentId = null;
        saveLocal();
        showToast("Yorum silindi");
        render();
      });
    });
    document.querySelectorAll("[data-c-report]").forEach((el) => {
      el.addEventListener("click", () => {
        openMenuId = null;
        showToast("Bildirim alındı.");
        render();
      });
    });

    // Avatar upload on channel page
    document.getElementById("avatar-file-input")?.addEventListener("change", (e) => {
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
        render();
      };
      reader.readAsDataURL(f);
    });

    // Auth Form
    document.getElementById("auth-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const rawUser = document.getElementById("auth-username").value.trim();
      const handle = rawUser.toLowerCase().replace(/[^a-z0-9_.]/g, "");
      const pass = document.getElementById("auth-pass").value;
      const errEl = document.getElementById("auth-err");
      if (!handle) { errEl.textContent = "Geçerli bir kullanıcı adı girin."; return; }

      const isGekdake = handle === "gekdake";
      const gekdakeCloud = (cloud.channels || []).find((c) => c.handle.toLowerCase() === "gekdake");

      if (modalMode === "signup") {
        const existing = local.users.find((u) => u.handle.toLowerCase() === handle);
        if (existing) { errEl.textContent = "Bu kullanıcı adı zaten alınmış."; return; }
        const disp = isGekdake ? "Gekdake" : (document.getElementById("auth-display")?.value.trim() || rawUser);
        const newUser = {
          id: crypto.randomUUID(),
          channelId: isGekdake && gekdakeCloud ? gekdakeCloud.id : crypto.randomUUID(),
          handle,
          displayName: disp,
          password: pass,
          avatarUrl: isGekdake && gekdakeCloud ? gekdakeCloud.avatarUrl : null,
          verified: isGekdake,
          isAdmin: isGekdake
        };
        local.users.push(newUser);
        local.currentUser = newUser;
        modalMode = null;
        saveLocal();
        showToast("Hoş geldin, " + newUser.displayName + "!");
        render();
      } else {
        let found = local.users.find((u) => u.handle.toLowerCase() === handle && u.password === pass);
        if (!found && isGekdake) {
          // Owner login creates/restores Gekdake verified admin session on this browser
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
              isAdmin: true
            };
            local.users.push(found);
          }
        }
        if (!found) { errEl.textContent = "Kullanıcı adı veya şifre hatalı."; return; }
        local.currentUser = found;
        modalMode = null;
        saveLocal();
        showToast("Giriş yapıldı: " + found.displayName);
        render();
      }
    });

    // Upload Form (persists video binary in IndexedDB!)
    document.getElementById("upload-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const me = local.currentUser;
      if (!me) return;
      const file = document.getElementById("up-file").files?.[0];
      const title = document.getElementById("up-title").value.trim();
      const desc = document.getElementById("up-desc").value.trim();
      if (!file || !title) return;

      const vid = crypto.randomUUID();
      const idbKey = "vid-" + vid;
      await saveBlob(idbKey, file);
      const blobUrl = URL.createObjectURL(file);
      blobUrlCache[idbKey] = blobUrl;

      // Capture thumbnail frame + duration from HTML5 video element
      const meta = await new Promise((resolve) => {
        const tv = document.createElement("video");
        tv.preload = "metadata";
        tv.muted = true;
        tv.src = blobUrl;
        tv.onloadeddata = () => { tv.currentTime = Math.min(1, (tv.duration || 0) * 0.2); };
        tv.onseeked = () => {
          try {
            const c = document.createElement("canvas");
            c.width = 640;
            c.height = 360;
            c.getContext("2d").drawImage(tv, 0, 0, 640, 360);
            resolve({ duration: tv.duration || 0, thumb: c.toDataURL("image/webp", 0.82), w: tv.videoWidth, h: tv.videoHeight });
          } catch {
            resolve({ duration: tv.duration || 0, thumb: null, w: 1280, h: 720 });
          }
        };
        tv.onerror = () => resolve({ duration: 0, thumb: null, w: 1280, h: 720 });
      });

      local.localVideos.unshift({
        id: vid,
        channelId: me.channelId,
        channelHandle: me.handle,
        channelName: me.displayName,
        channelAvatarUrl: me.avatarUrl || null,
        channelVerified: Boolean(me.verified),
        title,
        description: desc,
        durationS: meta.duration || null,
        views: 0,
        likes: 0,
        dislikes: 0,
        commentCount: 0,
        isShort: Boolean(meta.h > meta.w && meta.duration > 0 && meta.duration <= 60),
        publishedAt: new Date().toISOString(),
        thumbnailUrl: meta.thumb,
        videoUrl: blobUrl,
        idbVideoKey: idbKey
      });
      modalMode = null;
      saveLocal();
      showToast("Video yayınlandı!");
      navigate("/watch?v=" + vid);
    });
  }

  document.addEventListener("click", () => {
    if (openMenuId) { openMenuId = null; render(); }
  });
  window.addEventListener("popstate", () => render());

  async function init() {
    // Hydrate saved IndexedDB video blobs
    for (const v of local.localVideos || []) {
      if (v.idbVideoKey) {
        const u = await loadBlobUrl(v.idbVideoKey);
        if (u) blobUrlCache[v.idbVideoKey] = u;
      }
    }

    // 1. Load bundled cloud-state.json first for instant paint
    try {
      const r = await fetch(BASE + "/cloud-state.json", { cache: "no-cache" });
      if (r.ok) cloud = await r.json();
    } catch {}
    render();

    // 2. Check GitHub Release CDN for fresher cloud-state.json & optional live API tunnel
    try {
      const relRes = await fetch(RELEASE_API, { headers: { Accept: "application/vnd.github+json" } });
      if (relRes.ok) {
        const rel = await relRes.json();
        if (rel.body) {
          try {
            const meta = JSON.parse(rel.body);
            if (meta.liveApi && String(meta.liveApi).startsWith("https://")) {
              liveApi = meta.liveApi;
            }
          } catch {}
        }
        // Check if cloud-state.json asset exists on release with fresher data
        const hasFreshJson = (rel.assets || []).some((a) => a.name === "cloud-state.json");
        if (hasFreshJson) {
          void liveApi;
        }
      }
    } catch {}
  }

  init();
})();
`;

const htmlTemplate = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>LahmacunTube</title>
  <meta name="description" content="Türkiye'nin video paylaşım ve canlı yayın platformu.">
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
  <link rel="stylesheet" href="/youtube-remake/styles.css">
  <script>
    // Fallback stylesheet path when tested locally at root '/'
    if (!location.pathname.startsWith("/youtube-remake")) {
      document.write('<link rel="stylesheet" href="/styles.css">');
    }
  </script>
</head>
<body>
  <div id="app"></div>
  <div id="lt-toast" class="toast" style="display:none" role="status"></div>
  <script>
    (function () {
      var s = document.createElement("script");
      s.src = location.pathname.startsWith("/youtube-remake") ? "/youtube-remake/app.js" : "/app.js";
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

console.log("[build-github-pages] Built pages-dist/ successfully.");
