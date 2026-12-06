#!/usr/bin/env node
// Syncs public channels, videos, comments, likes, and media files from
// data/youtube.sqlite + data/storage/ to GitHub Release `media-cdn` and
// writes a sanitized `public/cloud-state.json` (zero emails, zero passwords,
// zero tokens, zero IPs) so https://ormanabi.github.io/youtube-remake/ works
// 24/7 even when the local PC is powered off.

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dataDir = join(root, "data");
const storageRoot = join(dataDir, "storage");
const dbPath = join(dataDir, "youtube.sqlite");
const outPath = join(root, "public", "cloud-state.json");
const quiet = process.argv.includes("--quiet");

const REPO = "ormanabi/youtube-remake";
const RELEASE_TAG = "media-cdn";
const CDN_BASE = `https://github.com/${REPO}/releases/download/${RELEASE_TAG}`;

function log(msg) {
  if (!quiet) console.log(`[sync-github-cloud] ${msg}`);
}

function runGh(args) {
  return spawnSync("gh", args, { cwd: root, encoding: "utf8", windowsHide: true });
}

function findFfmpeg() {
  const check = spawnSync(process.platform === "win32" ? "where.exe" : "which", ["ffmpeg"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (check.status === 0 && check.stdout.trim()) return check.stdout.trim().split(/\r?\n/)[0];
  const candidate = join(
    process.env.LOCALAPPDATA ?? "",
    "Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe",
  );
  return existsSync(candidate) ? candidate : null;
}

function resolveStorageDiskPath(urlOrKey) {
  if (!urlOrKey || typeof urlOrKey !== "string") return null;
  let clean = urlOrKey.trim();
  const pubIdx = clean.indexOf("/storage/v1/object/public/");
  if (pubIdx >= 0) {
    const sub = clean.slice(pubIdx + "/storage/v1/object/public/".length);
    const slash = sub.indexOf("/");
    if (slash > 0) {
      const bucket = sub.slice(0, slash);
      const rel = normalize(sub.slice(slash + 1)).replace(/^([/\\])+/, "");
      const p = join(storageRoot, bucket, rel);
      if (existsSync(p)) return p;
    }
  }
  if (clean.startsWith("direct/")) {
    const sub = clean.slice("direct/".length);
    const p = join(storageRoot, "videos", normalize(sub).replace(/^([/\\])+/, ""));
    if (existsSync(p)) return p;
  }
  if (clean.startsWith("uploads/")) {
    const sub = clean.slice("uploads/".length);
    const p = join(storageRoot, "videos", normalize(sub).replace(/^([/\\])+/, ""));
    if (existsSync(p)) return p;
  }
  return null;
}

function ensureReleaseAndListAssets() {
  const view = runGh(["release", "view", RELEASE_TAG, "--repo", REPO, "--json", "assets"]);
  if (view.status !== 0) {
    log(`Creating GitHub Release '${RELEASE_TAG}'...`);
    const created = runGh([
      "release",
      "create",
      RELEASE_TAG,
      "--repo",
      REPO,
      "--title",
      "LahmacunTube Media CDN",
      "--notes",
      "{}",
    ]);
    if (created.status !== 0) {
      log(`Could not create release: ${created.stderr}`);
      return null;
    }
    return new Map();
  }
  try {
    const parsed = JSON.parse(view.stdout);
    const map = new Map();
    for (const a of parsed.assets ?? []) {
      map.set(a.name, Number(a.size) || 0);
    }
    return map;
  } catch {
    return new Map();
  }
}

function uploadAssetIfNeeded(existingAssets, diskPath, assetName, optimizeMp4 = false) {
  if (!existingAssets || !diskPath || !existsSync(diskPath)) return null;
  const st = statSync(diskPath);
  if (!st.isFile() || st.size === 0) return null;

  // Skip re-uploading if already present with non-zero size
  if (existingAssets.has(assetName) && existingAssets.get(assetName) > 0) {
    return `${CDN_BASE}/${assetName}`;
  }

  let uploadPath = diskPath;
  let tempPath = null;
  if (optimizeMp4 && extname(diskPath).toLowerCase() === ".mp4") {
    const ffmpeg = findFfmpeg();
    if (ffmpeg) {
      const tmpDir = join(dataDir, "tmp-cdn");
      mkdirSync(tmpDir, { recursive: true });
      tempPath = join(tmpDir, assetName);
      log(`Preparing faststart MP4 for instant streaming: ${assetName} (${Math.round(st.size / 1048576)} MB)...`);
      const ff = spawnSync(
        ffmpeg,
        ["-hide_banner", "-loglevel", "error", "-y", "-i", diskPath, "-c", "copy", "-movflags", "+faststart", tempPath],
        { windowsHide: true },
      );
      if (ff.status === 0 && existsSync(tempPath) && statSync(tempPath).size > 0) {
        uploadPath = tempPath;
      } else {
        tempPath = null;
      }
    }
  } else {
    const tmpDir = join(dataDir, "tmp-cdn");
    mkdirSync(tmpDir, { recursive: true });
    tempPath = join(tmpDir, assetName);
    copyFileSync(diskPath, tempPath);
    uploadPath = tempPath;
  }

  log(`Uploading ${assetName} to GitHub Release CDN...`);
  const up = runGh(["release", "upload", RELEASE_TAG, `${uploadPath}#${assetName}`, "--clobber", "--repo", REPO]);
  if (tempPath && existsSync(tempPath)) {
    try {
      rmSync(tempPath, { force: true });
    } catch {}
  }
  if (up.status !== 0) {
    log(`Upload failed for ${assetName}: ${up.stderr}`);
    return null;
  }
  existingAssets.set(assetName, st.size);
  return `${CDN_BASE}/${assetName}`;
}

function main() {
  if (!existsSync(dbPath)) {
    mkdirSync(join(root, "public"), { recursive: true });
    if (!existsSync(outPath)) {
      writeFileSync(
        outPath,
        JSON.stringify({ version: 1, syncedAt: new Date().toISOString(), channels: [], videos: [], comments: [], communityPosts: [] }, null, 2) + "\n",
      );
    }
    return;
  }

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const existingAssets = ensureReleaseAndListAssets();

  const rawChannels = db.prepare("SELECT * FROM channels ORDER BY verified DESC, subscriber_count DESC, created_at ASC").all();
  const profilesById = new Map(db.prepare("SELECT id, username, display_name, avatar_url, role FROM profiles").all().map((p) => [p.id, p]));

  const channelAvatarMap = new Map();
  const channels = rawChannels.map((c) => {
    const prof = profilesById.get(c.owner_id);
    const avDisk = resolveStorageDiskPath(c.avatar_url ?? prof?.avatar_url);
    const avExt = avDisk ? extname(avDisk).toLowerCase() || ".webp" : ".webp";
    const avUrl = avDisk ? uploadAssetIfNeeded(existingAssets, avDisk, `avatar-${c.id}${avExt}`) : null;
    if (avUrl) channelAvatarMap.set(c.owner_id, avUrl);

    const bnDisk = resolveStorageDiskPath(c.banner_url);
    const bnExt = bnDisk ? extname(bnDisk).toLowerCase() || ".webp" : ".webp";
    const bnUrl = bnDisk ? uploadAssetIfNeeded(existingAssets, bnDisk, `banner-${c.id}${bnExt}`) : null;

    return {
      id: c.id,
      handle: c.handle,
      name: c.name,
      description: c.description || "",
      avatarUrl: avUrl,
      bannerUrl: bnUrl,
      verified: Boolean(c.verified),
      isAdmin: prof?.role === "admin",
      subscriberCount: Number(c.subscriber_count) || 0,
      videoCount: Number(c.video_count) || 0,
      createdAt: c.created_at,
    };
  });

  const channelById = new Map(channels.map((c) => [c.id, c]));
  const channelByOwner = new Map(rawChannels.map((c) => [c.owner_id, channelById.get(c.id)]));

  const rawVideos = db
    .prepare("SELECT * FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL ORDER BY COALESCE(published_at, created_at) DESC")
    .all();

  const videos = rawVideos
    .map((v) => {
      const ch = channelById.get(v.channel_id);
      if (!ch) return null;
      const isWebRtc = typeof v.hls_key === "string" && v.hls_key.startsWith("webrtc://");
      const vidDisk = resolveStorageDiskPath(v.hls_key) ?? resolveStorageDiskPath(v.source_key);
      // Skip abandoned WebRTC placeholders that have no recorded video file
      if (isWebRtc && !vidDisk) return null;

      const vidExt = vidDisk ? extname(vidDisk).toLowerCase() || ".mp4" : ".mp4";
      const videoUrl = vidDisk ? uploadAssetIfNeeded(existingAssets, vidDisk, `video-${v.id}${vidExt}`, true) : null;
      if (!videoUrl) return null;

      const thDisk = resolveStorageDiskPath(v.thumbnail_url);
      const thExt = thDisk ? extname(thDisk).toLowerCase() || ".webp" : ".webp";
      const thumbnailUrl = thDisk ? uploadAssetIfNeeded(existingAssets, thDisk, `thumb-${v.id}${thExt}`) : null;

      const likes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'like'").get(v.id).c;
      const dislikes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'dislike'").get(v.id).c;
      const commentCount = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE video_id = ? AND deleted = 0").get(v.id).c;

      return {
        id: v.id,
        channelId: ch.id,
        channelHandle: ch.handle,
        channelName: ch.name,
        channelAvatarUrl: ch.avatarUrl,
        channelVerified: ch.verified,
        title: v.title,
        description: v.description || "",
        durationS: v.duration_s ? Number(v.duration_s) : null,
        width: v.width ? Number(v.width) : 1280,
        height: v.height ? Number(v.height) : 720,
        views: Number(v.views) || 0,
        likes: Number(likes) || 0,
        dislikes: Number(dislikes) || 0,
        commentCount: Number(commentCount) || 0,
        commentsMode: v.comments_mode || "on",
        isShort: Boolean(v.is_short),
        publishedAt: v.published_at || v.created_at,
        thumbnailUrl,
        videoUrl,
      };
    })
    .filter(Boolean);

  const validVideoIds = new Set(videos.map((v) => v.id));
  for (const ch of channels) {
    ch.videoCount = videos.filter((v) => v.channelId === ch.id).length;
  }

  const rawComments = db.prepare("SELECT * FROM comments WHERE deleted = 0 ORDER BY created_at ASC").all();
  const videoOwnerMap = new Map(rawVideos.map((v) => [v.id, v.owner_id]));

  const comments = rawComments
    .filter((c) => validVideoIds.has(c.video_id))
    .map((c) => {
      const ch = channelByOwner.get(c.user_id);
      const prof = profilesById.get(c.user_id);
      const likes = db.prepare("SELECT COUNT(*) AS c FROM comment_likes WHERE comment_id = ?").get(c.id).c;
      const replyCount = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE parent_id = ? AND deleted = 0").get(c.id).c;
      return {
        id: c.id,
        videoId: c.video_id,
        parentId: c.parent_id || null,
        replyToHandle: c.reply_to_handle || null,
        body: c.body,
        likes: Number(likes) || 0,
        replyCount: Number(replyCount) || 0,
        pinned: Boolean(c.pinned),
        hearted: Boolean(c.hearted),
        createdAt: c.created_at,
        editedAt: c.edited_at || null,
        byOwner: videoOwnerMap.get(c.video_id) === c.user_id,
        author: {
          handle: ch?.handle ?? prof?.username ?? "user",
          name: ch?.name || prof?.display_name || prof?.username || "Kullanıcı",
          avatarUrl: ch?.avatarUrl ?? channelAvatarMap.get(c.user_id) ?? null,
          verified: Boolean(ch?.verified),
        },
      };
    });

  const rawPosts = db.prepare("SELECT * FROM community_posts ORDER BY created_at DESC").all();
  const communityPosts = rawPosts
    .map((p) => {
      const ch = channelById.get(p.channel_id);
      if (!ch) return null;
      let opts = [];
      try {
        opts = JSON.parse(p.poll_options || "[]");
      } catch {
        opts = [];
      }
      const votes = db.prepare("SELECT option_index, COUNT(*) AS c FROM community_poll_votes WHERE post_id = ? GROUP BY option_index").all(p.id);
      const voteMap = new Map(votes.map((v) => [Number(v.option_index), Number(v.c)]));
      let totalVotes = 0;
      const pollOptions = opts.map((text, index) => {
        const count = voteMap.get(index) || 0;
        totalVotes += count;
        return { index, text: String(text), votes: count };
      });
      return {
        id: p.id,
        channelId: ch.id,
        channelHandle: ch.handle,
        channelName: ch.name,
        channelAvatarUrl: ch.avatarUrl,
        channelVerified: ch.verified,
        body: p.body || "",
        imageUrl: null,
        pollOptions,
        totalVotes,
        likeCount: Number(p.like_count) || 0,
        createdAt: p.created_at,
      };
    })
    .filter(Boolean);

  const snapshot = {
    version: 1,
    syncedAt: new Date().toISOString(),
    channels,
    videos,
    comments,
    communityPosts,
  };

  mkdirSync(join(root, "public"), { recursive: true });
  writeFileSync(outPath, JSON.stringify(snapshot, null, 2) + "\n");
  log(`Wrote ${outPath} (${channels.length} channels, ${videos.length} videos, ${comments.length} comments).`);

  // Also publish live endpoint metadata in release notes if LIVE_URL.txt has an HTTPS tunnel
  const liveUrlPath = join(root, "LIVE_URL.txt");
  if (existingAssets && existsSync(liveUrlPath)) {
    const liveUrl = readFileSync(liveUrlPath, "utf8").trim();
    if (liveUrl.startsWith("https://")) {
      const notes = JSON.stringify({ liveApi: liveUrl, updatedAt: new Date().toISOString() });
      runGh(["release", "edit", RELEASE_TAG, "--repo", REPO, "--notes", notes]);
    }
  }

  // Upload latest snapshot JSON to release CDN too so Pages fetches fresh data even without rebuild!
  if (existingAssets && existsSync(outPath)) {
    const tmpJson = join(dataDir, "tmp-cdn", "cloud-state.json");
    mkdirSync(join(dataDir, "tmp-cdn"), { recursive: true });
    copyFileSync(outPath, tmpJson);
    runGh(["release", "upload", RELEASE_TAG, `${tmpJson}#cloud-state.json`, "--clobber", "--repo", REPO]);
    try {
      rmSync(tmpJson, { force: true });
    } catch {}
  }
}

main();
