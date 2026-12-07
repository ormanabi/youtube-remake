#!/usr/bin/env node
// All-in-one self-contained online server for YouTube Remake:
//   1. Persistent SQLite database (`node:sqlite` in `data/youtube.sqlite`)
//   2. Persistent media storage (`data/storage/`) with HTTP 206 Range streaming
//   3. Built-in WebSocket Realtime server (`/realtime/v1/websocket`) for Live WebRTC & Live Chat
//   4. Reverse proxy to `next start` + automatic Cloudflare HTTPS Quick Tunnel (`trycloudflare.com`)

import { spawn, spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import {
  cpSync,
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { Agent as HttpAgent, createServer, request as httpRequest } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dataDir = join(root, "data");
const storageRoot = join(dataDir, "storage");
const hlsRoot = join(dataDir, "hls");
mkdirSync(storageRoot, { recursive: true });
mkdirSync(hlsRoot, { recursive: true });

const GATEWAY_PORT = Number(process.env.PORT ?? process.env.GATEWAY_PORT ?? 3400);
const NEXT_PORT = Number(process.env.NEXT_PORT ?? 3401);
const USE_TUNNEL = !process.argv.includes("--no-tunnel");

const secretPath = join(dataDir, "jwt.secret");
const JWT_SECRET = existsSync(secretPath)
  ? readFileSync(secretPath, "utf8").trim()
  : (() => {
      const s = randomBytes(32).toString("hex");
      writeFileSync(secretPath, s);
      return s;
    })();

// 1. SQLite Schema & Seed -------------------------------------------------------------

const db = new DatabaseSync(join(dataDir, "youtube.sqlite"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS feature_flags (
    key TEXT PRIMARY KEY,
    label TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    mode TEXT NOT NULL DEFAULT 'everyone',
    users TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    display_name TEXT NOT NULL DEFAULT '',
    avatar_url TEXT,
    bio TEXT NOT NULL DEFAULT '',
    birthdate TEXT,
    onboarded INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'user',
    history_paused INTEGER NOT NULL DEFAULT 0,
    email_placeholder INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY,
    owner_id TEXT UNIQUE NOT NULL,
    handle TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    links TEXT NOT NULL DEFAULT '[]',
    avatar_url TEXT,
    banner_url TEXT,
    handle_changed_at TEXT,
    subscriber_count INTEGER NOT NULL DEFAULT 0,
    video_count INTEGER NOT NULL DEFAULT 0,
    verified INTEGER NOT NULL DEFAULT 0,
    comments_default TEXT NOT NULL DEFAULT 'on',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS videos (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'public',
    status TEXT NOT NULL DEFAULT 'ready',
    source_key TEXT,
    source_bytes INTEGER,
    source_mime TEXT,
    duration_s REAL,
    width INTEGER,
    height INTEGER,
    thumbnail_url TEXT,
    thumbnail_name TEXT,
    hls_key TEXT,
    preview_sprite_key TEXT,
    renditions TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    views INTEGER NOT NULL DEFAULT 0,
    like_count INTEGER NOT NULL DEFAULT 0,
    dislike_count INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    comments_mode TEXT,
    is_short INTEGER NOT NULL DEFAULT 0,
    short_choice INTEGER,
    deleted_at TEXT,
    trash_visibility TEXT,
    error TEXT,
    created_at TEXT NOT NULL,
    published_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reactions (
    video_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (video_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS history (
    user_id TEXT NOT NULL,
    video_id TEXT NOT NULL,
    position_s REAL NOT NULL DEFAULT 0,
    watched_at TEXT NOT NULL,
    PRIMARY KEY (user_id, video_id)
  );

  CREATE TABLE IF NOT EXISTS view_days (
    viewer_key TEXT NOT NULL,
    video_id TEXT NOT NULL,
    day TEXT NOT NULL,
    played_s REAL NOT NULL DEFAULT 0,
    counted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (viewer_key, video_id, day)
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    user_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    notify INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, channel_id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    parent_id TEXT,
    reply_to_handle TEXT,
    body TEXT NOT NULL,
    like_count INTEGER NOT NULL DEFAULT 0,
    reply_count INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    hearted INTEGER NOT NULL DEFAULT 0,
    deleted INTEGER NOT NULL DEFAULT 0,
    edited_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS comment_likes (
    comment_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (comment_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS community_posts (
    id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    image_url TEXT,
    poll_options TEXT NOT NULL DEFAULT '[]',
    like_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_post_likes (
    post_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS community_poll_votes (
    post_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    option_index INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS live_streams (
    video_id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'live',
    stream_mode TEXT NOT NULL DEFAULT 'webrtc',
    started_at TEXT NOT NULL,
    ended_at TEXT
  );

  CREATE TABLE IF NOT EXISTS live_chat_messages (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    author_avatar_url TEXT,
    author_handle TEXT,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    sender_handle TEXT,
    handled_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS blocked_words (
    word TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  );
`);

const ALL_FLAGS = [
  ["accounts", "Accounts", "everyone"],
  ["channels", "Channels", "everyone"],
  ["upload", "Upload", "everyone"],
  ["processing", "Processing", "everyone"],
  ["watch", "Watch page", "everyone"],
  ["feed", "Home feed", "everyone"],
  ["subscriptions", "Subscriptions", "everyone"],
  ["search", "Search", "everyone"],
  ["engagement", "Likes and views", "everyone"],
  ["comments", "Comments", "everyone"],
  ["shorts", "Shorts", "everyone"],
  ["studio", "Creator studio", "everyone"],
  ["stats", "Analytics", "everyone"],
  ["moderation", "Moderation", "everyone"],
  ["launch", "Public pages", "everyone"],
  ["maintenance", "Maintenance", "off"],
  ["yapin", "Yapin", "off"],
  ["flag_panel", "Flag panel", "everyone"],
];
const insFlag = db.prepare(
  "INSERT INTO feature_flags (key, label, mode, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO NOTHING",
);
const nowIso = () => new Date().toISOString();
for (const [k, label, mode] of ALL_FLAGS) insFlag.run(k, label, mode, nowIso());

function findExecutable(name, candidates = []) {
  const check = spawnSync(process.platform === "win32" ? "where.exe" : "which", [name], { encoding: "utf8" });
  if (check.status === 0 && check.stdout.trim()) return check.stdout.trim().split(/\r?\n/)[0];
  for (const p of candidates) if (existsSync(p)) return p;
  return null;
}

const FFMPEG_BIN = findExecutable("ffmpeg", [
  join(
    process.env.LOCALAPPDATA ?? "",
    "Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0.2-full_build\\bin\\ffmpeg.exe",
  ),
]);

try {
  db.exec("ALTER TABLE channels ADD COLUMN verified INTEGER NOT NULL DEFAULT 0");
} catch {
  // Column already exists.
}
try {
  db.exec("ALTER TABLE profiles ADD COLUMN banned INTEGER NOT NULL DEFAULT 0");
} catch {
  // Column already exists.
}

/** The reserved owner name. Only the account whose e-mail is OWNER_EMAIL may use it. */
function isGekdake(value) {
  return typeof value === "string" && value.trim().replace(/^@/, "").toLowerCase() === "gekdake";
}

function ownerEmail() {
  const fromEnv = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (fromEnv) return fromEnv;
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'OWNER_EMAIL'").get();
  return row?.value?.trim().toLowerCase() || "";
}

/** True only for a request made on this computer, never one that came through the public tunnel. */
function isLocalRequest(req) {
  if (req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || req.headers["cf-ray"]) return false;
  const addr = req.socket?.remoteAddress ?? "";
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
}

/**
 * The Gekdake owner is claimed once by the first account that registers or claims Gekdake,
 * and is then permanently locked to that account's e-mail address.
 */
function claimOwnerIfUnset(email) {
  const clean = String(email ?? "").trim().toLowerCase();
  if (!clean) return false;
  const current = ownerEmail();
  if (current) return current === clean;
  setSetting("OWNER_EMAIL", clean);
  return true;
}
function isOwnerUserId(userId) {
  const email = ownerEmail();
  if (!userId) return false;
  const u = db.prepare("SELECT email FROM users WHERE id = ?").get(userId);
  if (!u?.email) return false;
  if (!email) return false;
  return u.email.toLowerCase() === email;
}

function syncOwnerPrivileges() {
  // Clean up any legacy seeded bot accounts if present.
  const bots = db.prepare("SELECT id FROM users WHERE password_hash = 'seeded'").all();
  for (const b of bots) {
    db.prepare("DELETE FROM videos WHERE owner_id = ?").run(b.id);
    db.prepare("DELETE FROM community_posts WHERE owner_id = ?").run(b.id);
    db.prepare("DELETE FROM comments WHERE user_id = ?").run(b.id);
    db.prepare("DELETE FROM channels WHERE owner_id = ?").run(b.id);
    db.prepare("DELETE FROM profiles WHERE id = ?").run(b.id);
    db.prepare("DELETE FROM users WHERE id = ?").run(b.id);
  }
  // Clean up any abandoned 'uploading' video rows that have no stored source file on disk.
  const stuck = db.prepare("SELECT id, owner_id, source_mime FROM videos WHERE status = 'uploading'").all();
  for (const s of stuck) {
    const extMap = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv" };
    const ext = extMap[s.source_mime] ?? "mp4";
    const diskFile = join(storageRoot, "videos", s.owner_id, s.id, `source.${ext}`);
    if (!existsSync(diskFile)) {
      db.prepare("DELETE FROM videos WHERE id = ?").run(s.id);
    }
  }
  // Normalize any legacy absolute tunnel/local URLs stored in media columns.
  for (const vRow of db.prepare("SELECT id, thumbnail_url FROM videos WHERE thumbnail_url IS NOT NULL").all()) {
    const cleaned = cleanStorageUrl(vRow.thumbnail_url);
    if (cleaned !== vRow.thumbnail_url) {
      db.prepare("UPDATE videos SET thumbnail_url = ? WHERE id = ?").run(cleaned, vRow.id);
    }
  }
  for (const cRow of db.prepare("SELECT id, avatar_url, banner_url FROM channels").all()) {
    const av = cleanStorageUrl(cRow.avatar_url);
    const bn = cleanStorageUrl(cRow.banner_url);
    if (av !== cRow.avatar_url || bn !== cRow.banner_url) {
      db.prepare("UPDATE channels SET avatar_url = ?, banner_url = ? WHERE id = ?").run(av, bn, cRow.id);
    }
  }
  for (const pRow of db.prepare("SELECT id, avatar_url FROM profiles WHERE avatar_url IS NOT NULL").all()) {
    const av = cleanStorageUrl(pRow.avatar_url);
    if (av !== pRow.avatar_url) {
      db.prepare("UPDATE profiles SET avatar_url = ? WHERE id = ?").run(av, pRow.id);
    }
  }
  // Reconcile reaction & comment counters on startup.
  db.exec(`
    UPDATE comments SET
      like_count = (SELECT COUNT(*) FROM comment_likes cl WHERE cl.comment_id = comments.id),
      reply_count = (SELECT COUNT(*) FROM comments r WHERE r.parent_id = comments.id AND r.deleted = 0);
    UPDATE videos SET
      like_count = (SELECT COUNT(*) FROM reactions rx WHERE rx.video_id = videos.id AND rx.kind = 'like'),
      dislike_count = (SELECT COUNT(*) FROM reactions rx WHERE rx.video_id = videos.id AND rx.kind = 'dislike'),
      comment_count = (SELECT COUNT(*) FROM comments cm WHERE cm.video_id = videos.id AND cm.deleted = 0);
  `);
  // Ensure the founder account (OWNER_EMAIL) always stays admin, verified, and unbanned,
  // while preserving additional admins/verified channels granted via the Admin Panel.
  const email = ownerEmail();
  if (email) {
    const owner = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email);
    if (owner) {
      db.prepare("UPDATE profiles SET role = 'admin', banned = 0 WHERE id = ?").run(owner.id);
      db.prepare("UPDATE channels SET verified = 1 WHERE owner_id = ?").run(owner.id);
    }
  }
}

function hydrateCloudSnapshotIfEmpty() {
  const count = db.prepare("SELECT COUNT(*) AS c FROM channels").get().c;
  if (count > 0) return;
  const snapPath = join(root, "public", "cloud-state.json");
  if (!existsSync(snapPath)) return;
  try {
    const snap = JSON.parse(readFileSync(snapPath, "utf8"));
    const ownerByChannel = new Map();
    const userByHandle = new Map();
    for (const ch of snap.channels ?? []) {
      const uid = randomUUID();
      const handle = String(ch.handle).toLowerCase();
      const email = `${handle}@lahmacuntube.local`;
      const created = ch.createdAt || nowIso();
      const role = ch.isAdmin || handle === "gekdake" ? "admin" : "user";
      db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, 'CLOUD_HYDRATED', ?)").run(uid, email, created);
      db.prepare(
        "INSERT INTO profiles (id, username, display_name, avatar_url, bio, onboarded, role, created_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)",
      ).run(uid, handle, ch.name || handle, ch.avatarUrl || null, ch.description || "", role, created);
      db.prepare(
        "INSERT INTO channels (id, owner_id, handle, name, description, avatar_url, banner_url, subscriber_count, video_count, verified, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(
        ch.id,
        uid,
        handle,
        ch.name || handle,
        ch.description || "",
        ch.avatarUrl || null,
        ch.bannerUrl || null,
        Number(ch.subscriberCount) || 0,
        Number(ch.videoCount) || 0,
        ch.verified || handle === "gekdake" ? 1 : 0,
        created,
      );
      if (handle === "gekdake") setSetting("OWNER_EMAIL", email);
      ownerByChannel.set(ch.id, uid);
      userByHandle.set(handle, uid);
    }
    for (const v of snap.videos ?? []) {
      const uid = ownerByChannel.get(v.channelId);
      if (!uid || !v.videoUrl) continue;
      const pub = v.publishedAt || nowIso();
      db.prepare(
        `INSERT INTO videos (id, channel_id, owner_id, title, description, visibility, status, duration_s, width, height, thumbnail_url, hls_key, renditions, views, like_count, dislike_count, comment_count, is_short, short_choice, created_at, published_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'public', 'ready', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        v.id,
        v.channelId,
        uid,
        v.title,
        v.description || "",
        v.durationS ?? null,
        v.width ?? 1920,
        v.height ?? 1080,
        v.thumbnailUrl ?? null,
        v.videoUrl,
        JSON.stringify([{ name: "1080p", width: v.width ?? 1920, height: v.height ?? 1080 }]),
        Number(v.views) || 0,
        Number(v.likes) || 0,
        Number(v.dislikes) || 0,
        Number(v.commentCount) || 0,
        v.isShort ? 1 : 0,
        v.isShort ? 1 : 0,
        pub,
        pub,
        pub,
      );
    }
    for (const c of snap.comments ?? []) {
      const handle = String(c.author?.handle || "gekdake").toLowerCase();
      const uid = userByHandle.get(handle) || [...userByHandle.values()][0];
      if (!uid) continue;
      db.prepare(
        "INSERT INTO comments (id, video_id, user_id, parent_id, reply_to_handle, body, pinned, hearted, like_count, reply_count, deleted, created_at, edited_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)",
      ).run(
        c.id,
        c.videoId,
        uid,
        c.parentId || null,
        c.replyToHandle || null,
        c.body,
        c.pinned ? 1 : 0,
        c.hearted ? 1 : 0,
        Number(c.likes) || 0,
        Number(c.replyCount) || 0,
        c.createdAt || nowIso(),
        c.editedAt || null,
      );
    }
  } catch (err) {
    console.error("Cloud snapshot hydration warning:", err);
  }
}

hydrateCloudSnapshotIfEmpty();
syncOwnerPrivileges();

// 2. Password & JWT Helpers -----------------------------------------------------------

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hex] = stored.split(":");
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, "hex");
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

const b64url = (buf) => Buffer.from(buf).toString("base64url");

function signJwt(payload) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = createHmac("sha256", JWT_SECRET).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, b, sig] = parts;
  const expected = createHmac("sha256", JWT_SECRET).update(`${h}.${b}`).digest("base64url");
  if (sig !== expected) return null;
  try {
    const payload = JSON.parse(Buffer.from(b, "base64url").toString("utf8"));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function makeSession(userRow) {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = nowSec + 7 * 86400;
  const access_token = signJwt({
    sub: userRow.id,
    email: userRow.email,
    role: "authenticated",
    aud: "authenticated",
    iat: nowSec,
    exp,
  });
  const refresh_token = signJwt({ sub: userRow.id, type: "refresh", exp: nowSec + 30 * 86400 });
  const authUser = {
    id: userRow.id,
    aud: "authenticated",
    role: "authenticated",
    email: userRow.email,
    email_confirmed_at: userRow.created_at,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    created_at: userRow.created_at,
    updated_at: userRow.created_at,
  };
  return {
    user: authUser,
    session: {
      access_token,
      refresh_token,
      token_type: "bearer",
      expires_in: 7 * 86400,
      expires_at: exp,
      user: authUser,
    },
  };
}

function currentUserFromReq(req) {
  const auth = req.headers.authorization ?? "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const claims = verifyJwt(m[1].trim());
  if (!claims?.sub) return null;
  const u = db.prepare("SELECT * FROM users WHERE id = ?").get(claims.sub);
  return u ?? null;
}

// 3. Built-in WebSocket Realtime Server (RFC 6455 + Supabase Serializer v2) -----------

const wsClients = new Set(); // { socket, topics: Set<string>, buffer: Buffer }

function wsEncodeText(str) {
  const payload = Buffer.from(str, "utf8");
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function handleRealtimeFrame(client, opcode, payloadBuf) {
  if (opcode === 0x8) {
    client.socket.end();
    return;
  }
  if (opcode === 0x9) {
    // Pong
    const pong = Buffer.concat([Buffer.from([0x8a, payloadBuf.length]), payloadBuf]);
    client.socket.write(pong);
    return;
  }

  // Binary frame: Supabase Serializer v2 userBroadcastPush (kind === 3)
  if (opcode === 0x2 && payloadBuf.length >= 7 && payloadBuf[0] === 3) {
    const joinRefLen = payloadBuf[1];
    const refLen = payloadBuf[2];
    const topicLen = payloadBuf[3];
    const eventLen = payloadBuf[4];
    const metaLen = payloadBuf[5];
    const encoding = payloadBuf[6];
    let offset = 7 + joinRefLen + refLen;
    const topic = payloadBuf.subarray(offset, offset + topicLen).toString("utf8");
    offset += topicLen;
    const userEvent = payloadBuf.subarray(offset, offset + eventLen).toString("utf8");
    offset += eventLen + metaLen;
    const bodyText = payloadBuf.subarray(offset).toString("utf8");
    let parsed = {};
    if (encoding === 1) {
      try {
        parsed = JSON.parse(bodyText);
      } catch {
        parsed = {};
      }
    }
    const outFrame = wsEncodeText(
      JSON.stringify([null, null, topic, "broadcast", { type: "broadcast", event: userEvent, payload: parsed }]),
    );
    for (const other of wsClients) {
      if (other !== client && other.topics.has(topic)) {
        try {
          other.socket.write(outFrame);
        } catch {
          // disconnected socket
        }
      }
    }
    return;
  }

  if (opcode === 0x1) {
    let msg;
    try {
      msg = JSON.parse(payloadBuf.toString("utf8"));
    } catch {
      return;
    }
    const [joinRef, ref, topic, event, payload] = Array.isArray(msg)
      ? msg
      : [msg.join_ref ?? null, msg.ref ?? null, msg.topic, msg.event, msg.payload];

    if (event === "phx_join" && typeof topic === "string") {
      client.topics.add(topic);
      client.socket.write(wsEncodeText(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }])));
    } else if (event === "phx_leave" && typeof topic === "string") {
      client.topics.delete(topic);
      client.socket.write(wsEncodeText(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }])));
    } else if (event === "heartbeat") {
      client.socket.write(wsEncodeText(JSON.stringify([null, ref, "phoenix", "phx_reply", { status: "ok", response: {} }])));
    } else if (event === "access_token") {
      client.socket.write(wsEncodeText(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }])));
    } else if (event === "broadcast" && typeof topic === "string") {
      const outFrame = wsEncodeText(JSON.stringify([null, null, topic, "broadcast", payload]));
      for (const other of wsClients) {
        if (other !== client && other.topics.has(topic)) {
          try {
            other.socket.write(outFrame);
          } catch {}
        }
      }
    }
  }
}

function upgradeRealtimeWebSocket(req, socket) {
  const key = req.headers["sec-websocket-key"];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      "\r\n",
    ].join("\r\n"),
  );

  const client = { socket, topics: new Set(), buffer: Buffer.alloc(0) };
  wsClients.add(client);

  socket.on("data", (chunk) => {
    client.buffer = Buffer.concat([client.buffer, chunk]);
    while (client.buffer.length >= 2) {
      const first = client.buffer[0];
      const second = client.buffer[1];
      const opcode = first & 0x0f;
      const masked = (second & 0x80) !== 0;
      let len = second & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (client.buffer.length < 4) return;
        len = client.buffer.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (client.buffer.length < 10) return;
        len = Number(client.buffer.readBigUInt64BE(2));
        offset = 10;
      }
      const maskBytes = masked ? 4 : 0;
      if (client.buffer.length < offset + maskBytes + len) return;
      const mask = masked ? client.buffer.subarray(offset, offset + 4) : null;
      offset += maskBytes;
      const data = Buffer.from(client.buffer.subarray(offset, offset + len));
      if (mask) {
        for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      }
      client.buffer = client.buffer.subarray(offset + len);
      handleRealtimeFrame(client, opcode, data);
    }
  });

  const cleanup = () => wsClients.delete(client);
  socket.on("close", cleanup);
  socket.on("error", cleanup);
}

// 4. Static File & Range Streaming Helper ---------------------------------------------

const MIME_TYPES = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
  ".m3u8": "application/vnd.apple.mpegurl",
  ".m4s": "video/iso.segment",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".vtt": "text/vtt; charset=utf-8",
};

function serveFileWithRange(req, res, filePath, cacheControl = "public, max-age=3600") {
  if (!existsSync(filePath)) {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not_found" }));
    return;
  }
  const st = statSync(filePath);
  if (!st.isFile()) {
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not_found" }));
    return;
  }
  const mime = MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range;

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(parseInt(m[2], 10), st.size - 1) : st.size - 1;
      if (start <= end && start < st.size) {
        res.writeHead(206, {
          "content-type": mime,
          "content-length": end - start + 1,
          "content-range": `bytes ${start}-${end}/${st.size}`,
          "accept-ranges": "bytes",
          "access-control-allow-origin": "*",
          "cache-control": cacheControl,
        });
        createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    "content-type": mime,
    "content-length": st.size,
    "accept-ranges": "bytes",
    "access-control-allow-origin": "*",
    "cache-control": cacheControl,
  });
  createReadStream(filePath).pipe(res);
}

// 5. SQLite Query Helpers & RPC Engine ------------------------------------------------

function parseJsonCol(val, fallback) {
  if (val === null || val === undefined) return fallback;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function cleanStorageUrl(val) {
  if (typeof val !== "string" || !val.trim()) return null;
  const idx = val.indexOf("/storage/v1/object/public/");
  if (idx >= 0) return val.slice(idx);
  return val.trim();
}

function hydrateChannel(row) {
  if (!row) return null;
  return {
    ...row,
    avatar_url: cleanStorageUrl(row.avatar_url),
    banner_url: cleanStorageUrl(row.banner_url),
    verified: Boolean(row.verified),
    links: parseJsonCol(row.links, []),
  };
}

function hydrateVideoFeedRow(v) {
  const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
  return {
    id: v.id,
    title: v.title,
    duration_s: v.duration_s,
    thumbnail_url: cleanStorageUrl(v.thumbnail_url),
    hls_key: v.hls_key,
    preview_sprite_key: v.preview_sprite_key,
    published_at: v.published_at ?? v.created_at,
    views: v.views,
    score: v.views,
    channel_id: v.channel_id,
    channel_handle: ch?.handle ?? "channel",
    channel_name: ch?.name ?? "Channel",
    channel_avatar_url: cleanStorageUrl(ch?.avatar_url ?? null),
    channel_verified: Boolean(ch?.verified),
    is_short: Boolean(v.is_short),
  };
}

function recalcChannelVideoCount(channelId) {
  const cnt = db
    .prepare("SELECT COUNT(*) AS c FROM videos WHERE channel_id = ? AND visibility = 'public' AND status = 'ready' AND deleted_at IS NULL")
    .get(channelId).c;
  db.prepare("UPDATE channels SET video_count = ? WHERE id = ?").run(cnt, channelId);
}

function ageOn(birthdateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(birthdateStr ?? ""));
  if (!m) return 0;
  const now = new Date();
  let age = now.getUTCFullYear() - Number(m[1]);
  const mo = now.getUTCMonth() + 1 - Number(m[2]);
  if (mo < 0 || (mo === 0 && now.getUTCDate() < Number(m[3]))) age--;
  return age;
}

function ensureUserChannel(userId, handleRaw, displayName) {
  const cleanHandle = String(handleRaw || "user")
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, "")
    .slice(0, 30) || `user_${userId.slice(0, 6)}`;
  const existing = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(userId);
  if (existing) return existing;
  let candidate = cleanHandle;
  let suffix = 1;
  while (db.prepare("SELECT 1 FROM channels WHERE handle = ?").get(candidate)) {
    candidate = `${cleanHandle.slice(0, 25)}${suffix++}`;
  }
  const chId = randomUUID();
  const created = nowIso();
  const owner = isOwnerUserId(userId);
  const verified = owner ? 1 : 0;
  // The reserved name is only for the owner; everybody else gets a different handle and name.
  if (!owner && isGekdake(candidate)) candidate = `${candidate}_`;
  const shownName = owner ? "Gekdake" : isGekdake(displayName) ? `${displayName}_` : displayName || candidate;
  db.prepare(
    "INSERT INTO channels (id, owner_id, handle, name, description, verified, created_at) VALUES (?, ?, ?, ?, '', ?, ?)",
  ).run(chId, userId, candidate, shownName, verified, created);
  return db.prepare("SELECT * FROM channels WHERE id = ?").get(chId);
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function corsHeadersFor(req) {
  const origin = req?.headers?.origin;
  if (origin) {
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-credentials": "true",
      vary: "Origin",
    };
  }
  return { "access-control-allow-origin": "*" };
}

function sendJson(res, status, data, extraHeaders = {}) {
  if (res.headersSent || res.writableEnded) return true;
  if (status === 200 && res._pgrstSingle && Array.isArray(data)) {
    res._pgrstSingle = false;
    if (data.length === 0) {
      return sendJson(res, 406, { code: "PGRST116", message: "No rows" }, extraHeaders);
    }
    data = data[0];
  }
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    ...corsHeadersFor(res._req),
    "access-control-allow-headers": "authorization, content-type, apikey, x-client-info, accept, prefer, x-append, x-upsert, cache-control, x-viewer-key",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "cache-control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
  return true;
}

function sendRpcError(res, message, status = 400) {
  return sendJson(res, status, { code: "P0001", message });
}

const oauthStates = new Map(); // state -> { redirectTo, codeChallenge, reqOrigin, createdAt }
const pkceCodes = new Map(); // code -> { userId, codeChallenge, createdAt }

function getSetting(key) {
  if (process.env[key]?.trim()) return process.env[key].trim();
  const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key);
  return row?.value?.trim() || "";
}

function setSetting(key, value) {
  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, String(value ?? "").trim());
}

function requestOriginOf(req) {
  const proto = String(req.headers["x-forwarded-proto"] ?? "http").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? `localhost:${GATEWAY_PORT}`)
    .split(",")[0]
    .trim();
  return `${proto}://${host}`;
}

function sendHtml(res, status, html) {
  if (res.headersSent || res.writableEnded) return true;
  res.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  res.end(html);
  return true;
}

function sendRedirect(res, location) {
  if (res.headersSent || res.writableEnded) return true;
  res.writeHead(302, { location, "cache-control": "no-store" });
  res.end();
  return true;
}

async function readFormBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return new URLSearchParams(raw);
}

// 6. Supabase REST / Auth / Storage Request Handler -----------------------------------

async function handleSupabaseApi(req, res, url) {
  res._req = req;
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      ...corsHeadersFor(req),
      "access-control-allow-headers": "authorization, content-type, apikey, x-client-info, accept, prefer, x-append, x-upsert, cache-control, x-viewer-key",
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    });
    res.end();
    return true;
  }

  if ((url.pathname === "/api/oauth/me" || url.pathname === "/api/auth/me") && req.method === "GET" && req.headers.authorization) {
    const me = currentUserFromReq(req);
    if (!me) return sendJson(res, 401, { authenticated: false, error: "unauthorized" });
    const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(me.id);
    const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(me.id);
    return sendJson(res, 200, {
      authenticated: true,
      id: me.id,
      email: me.email,
      username: p?.username ?? me.email.split("@")[0],
      display_name: p?.display_name ?? p?.username ?? me.email.split("@")[0],
      avatar_url: cleanStorageUrl(p?.avatar_url),
      role: p?.role ?? "user",
      isAdmin: p?.role === "admin",
      verified: Boolean(ch?.verified),
      channel_handle: ch?.handle ?? null,
    });
  }

  // Direct & HLS media paths
  const hlsMatch = url.pathname.match(/^\/hls\/([0-9a-f-]{36})\/(.+)$/i);
  if (hlsMatch) {
    const id = hlsMatch[1].toLowerCase();
    const rel = normalize(decodeURIComponent(hlsMatch[2])).replace(/^([/\\])+/, "");
    const ownFile = join(hlsRoot, id, rel);
    const sharedFile = join(hlsRoot, "_shared", rel);
    if (ownFile.startsWith(hlsRoot) && existsSync(ownFile)) {
      serveFileWithRange(req, res, ownFile, "public, max-age=86400");
      return true;
    }
    if (sharedFile.startsWith(hlsRoot) && existsSync(sharedFile)) {
      serveFileWithRange(req, res, sharedFile, "public, max-age=86400");
      return true;
    }
    sendJson(res, 404, { error: "not_found" });
    return true;
  }

  const directMatch = url.pathname.match(/^\/direct\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/([^/]+)$/i);
  if (directMatch) {
    const [, ownerId, videoId, fileName] = directMatch;
    const isImg = /\.(webp|jpe?g|png)$/i.test(fileName);
    const bucket = isImg ? "thumbnails" : "videos";
    const filePath = join(storageRoot, bucket, ownerId, videoId, fileName);
    if (filePath.startsWith(storageRoot)) {
      serveFileWithRange(req, res, filePath);
      return true;
    }
    sendJson(res, 404, { error: "not_found" });
    return true;
  }

  // Storage API (/storage/v1/...)
  if (url.pathname.startsWith("/storage/v1/")) {
    const sub = url.pathname.slice("/storage/v1".length);

    // Public or signed GET
    const getMatch = sub.match(/^\/object\/(?:public|sign)\/([^/]+)\/(.+)$/);
    if (req.method === "GET" && getMatch) {
      const bucket = decodeURIComponent(getMatch[1]);
      const rel = normalize(decodeURIComponent(getMatch[2])).replace(/^([/\\])+/, "");
      const target = join(storageRoot, bucket, rel);
      if (!target.startsWith(storageRoot)) {
        sendJson(res, 400, { error: "bad_path" });
        return true;
      }
      serveFileWithRange(req, res, target);
      return true;
    }

    // Create signed URL
    const signMatch = sub.match(/^\/object\/sign\/([^/]+)\/(.+)$/);
    if (req.method === "POST" && signMatch) {
      sendJson(res, 200, { signedURL: `/object/sign/${signMatch[1]}/${signMatch[2]}?token=ok` });
      return true;
    }

    // List files in bucket folder
    const listMatch = sub.match(/^\/object\/list\/([^/]+)$/);
    if (req.method === "POST" && listMatch) {
      const bucket = decodeURIComponent(listMatch[1]);
      const body = await readJsonBody(req);
      const prefix = normalize(String(body.prefix ?? "")).replace(/^([/\\])+/, "");
      const folder = join(storageRoot, bucket, prefix);
      if (!folder.startsWith(storageRoot) || !existsSync(folder)) {
        sendJson(res, 200, []);
        return true;
      }
      const items = readdirSync(folder, { withFileTypes: true }).map((d) => ({
        name: d.name,
        id: d.name,
        updated_at: nowIso(),
        created_at: nowIso(),
        last_accessed_at: nowIso(),
        metadata: {},
      }));
      sendJson(res, 200, items);
      return true;
    }

    // Delete objects in bucket
    const delBucketMatch = sub.match(/^\/object\/([^/]+)$/);
    if (req.method === "DELETE" && delBucketMatch) {
      const bucket = decodeURIComponent(delBucketMatch[1]);
      const body = await readJsonBody(req);
      const prefixes = Array.isArray(body.prefixes) ? body.prefixes : [];
      for (const p of prefixes) {
        const rel = normalize(String(p)).replace(/^([/\\])+/, "");
        const target = join(storageRoot, bucket, rel);
        if (target.startsWith(storageRoot) && existsSync(target)) {
          rmSync(target, { force: true, recursive: true });
        }
      }
      sendJson(res, 200, []);
      return true;
    }

    // Upload object (POST or PUT /storage/v1/object/<bucket>/<...path>)
    const upMatch = sub.match(/^\/object\/([^/]+)\/(.+)$/);
    if ((req.method === "POST" || req.method === "PUT") && upMatch) {
      const me = currentUserFromReq(req);
      if (!me) {
        sendJson(res, 401, { error: "Unauthorized", message: "Sign in first." });
        return true;
      }
      const bucket = decodeURIComponent(upMatch[1]);
      const rel = normalize(decodeURIComponent(upMatch[2])).replace(/^([/\\])+/, "");
      const target = join(storageRoot, bucket, rel);
      if (!target.startsWith(storageRoot)) {
        sendJson(res, 400, { error: "bad_path" });
        return true;
      }
      mkdirSync(dirname(target), { recursive: true });
      const contentType = String(req.headers["content-type"] ?? "");
      if (contentType.toLowerCase().startsWith("multipart/form-data")) {
        // @supabase/storage-js wraps Browser Blobs/Files (avatars, banners, thumbnails) in FormData.
        // Extract the binary file field cleanly so multipart headers never corrupt the image!
        const webReq = new Request("http://127.0.0.1/upload", {
          method: req.method,
          headers: { "content-type": contentType },
          body: Readable.toWeb(req),
          duplex: "half",
        });
        const form = await webReq.formData();
        let fileBuf = null;
        for (const [, val] of form.entries()) {
          if (val && typeof val === "object" && typeof val.arrayBuffer === "function") {
            fileBuf = Buffer.from(await val.arrayBuffer());
            break;
          }
        }
        if (!fileBuf) {
          sendJson(res, 400, { error: "empty_upload", message: "Yüklenecek dosya bulunamadı." });
          return true;
        }
        writeFileSync(target, fileBuf);
      } else {
        const append = String(req.headers["x-append"] ?? "") === "true";
        await new Promise((resolvePromise, rejectPromise) => {
          const ws = createWriteStream(target, { flags: append ? "a" : "w" });
          req.pipe(ws);
          ws.on("finish", resolvePromise);
          ws.on("error", rejectPromise);
          req.on("error", rejectPromise);
        });
      }
      sendJson(res, 200, { Key: `${bucket}/${rel.replace(/\\/g, "/")}`, Id: randomUUID() });
      return true;
    }
  }

  // Auth API (/auth/v1/...)
  if (url.pathname.startsWith("/auth/v1/")) {
    const sub = url.pathname.slice("/auth/v1".length);

    // Direct OAuth /me endpoint for Bearer token consumers
    if ((sub === "/me" || url.pathname === "/api/oauth/me") && req.method === "GET") {
      const me = currentUserFromReq(req);
      if (!me) return sendJson(res, 401, { error: "unauthorized", message: "Not signed in" });
      const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(me.id);
      const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(me.id);
      return sendJson(res, 200, {
        id: me.id,
        email: me.email,
        username: p?.username ?? me.email.split("@")[0],
        display_name: p?.display_name ?? p?.username ?? me.email.split("@")[0],
        avatar_url: cleanStorageUrl(p?.avatar_url),
        role: p?.role ?? "user",
        verified: Boolean(ch?.verified),
        channel_handle: ch?.handle ?? null,
      });
    }
    if (sub === "/me" && req.method === "GET") {
      // handled above
    }
    if (sub === "/authorize" && req.method === "GET") {
      const redirectTo = url.searchParams.get("redirect_to") || `${requestOriginOf(req)}/auth/callback?next=/`;
      const codeChallenge = url.searchParams.get("code_challenge") || "";
      const reqOrigin = requestOriginOf(req);
      const clientId = getSetting("GOOGLE_CLIENT_ID");
      const clientSecret = getSetting("GOOGLE_CLIENT_SECRET");

      if (clientId) {
        const state = randomUUID();
        oauthStates.set(state, { redirectTo, codeChallenge, reqOrigin, createdAt: Date.now() });
        const googleAuth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        googleAuth.searchParams.set("client_id", clientId);
        googleAuth.searchParams.set("redirect_uri", `${reqOrigin}/auth/v1/callback`);
        if (clientSecret) {
          googleAuth.searchParams.set("response_type", "code");
        } else {
          googleAuth.searchParams.set("response_type", "token id_token");
          googleAuth.searchParams.set("nonce", randomUUID());
        }
        googleAuth.searchParams.set("scope", "openid email profile");
        googleAuth.searchParams.set("state", state);
        googleAuth.searchParams.set("prompt", "select_account");
        return sendRedirect(res, googleAuth.toString());
      }

      const callbackUri = `${reqOrigin}/auth/v1/callback`;
      const authorizeAgain = `/auth/v1/authorize?${url.searchParams.toString()}`;
      return sendHtml(
        res,
        200,
        `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Google ile Giriş Kurulumu | LahmacunTube</title>
<style>body{margin:0;background:#f9f9f9;color:#030303;font-family:Roboto,Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}.card{background:#fff;border:1px solid #dadce0;border-radius:8px;max-width:480px;width:100%;padding:32px}.logo{display:flex;align-items:center;justify-content:center;gap:6px;font-size:22px;font-weight:700;letter-spacing:-1px;margin-bottom:16px}h1{font-size:20px;font-weight:500;margin:0 0 8px;text-align:center}p{font-size:14px;line-height:20px;color:#606060;margin:0 0 16px}code{display:block;background:#f2f2f2;padding:10px 12px;border-radius:4px;font-size:12px;word-break:break-all;margin:6px 0 16px;color:#030303}label{display:block;font-size:12px;color:#606060;margin-bottom:4px}input{width:100%;box-sizing:border-box;height:42px;border:1px solid #ccc;border-radius:4px;padding:0 12px;font-size:14px;margin-bottom:14px}.btn{display:inline-flex;align-items:center;justify-content:center;height:38px;padding:0 18px;border-radius:4px;background:#065fd4;color:#fff;font-weight:500;font-size:14px;border:none;cursor:pointer;text-decoration:none}.row{display:flex;align-items:center;justify-content:space-between;margin-top:8px}a.back{color:#065fd4;text-decoration:none;font-size:14px}</style></head>
<body><div class="card">
<div class="logo"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.77C18.25 5 12 5 12 5s-6.25 0-7.81.42a2.51 2.51 0 0 0-1.77 1.77C2 8.75 2 12 2 12s0 3.25.42 4.81a2.51 2.51 0 0 0 1.77 1.77C5.75 19 12 19 12 19s6.25 0 7.81-.42a2.51 2.51 0 0 0 1.77-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81z" fill="#ff0000"/><path d="M9.75 15.02l5.5-3.02-5.5-3.02v6.04z" fill="#fff"/></svg><span>LahmacunTube</span></div>
<h1>Google ile Giriş Bağlantısı</h1>
<p>Gerçek Google hesaplarıyla giriş yapılabilmesi için <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener" style="color:#065fd4">Google Cloud Console &gt; Credentials</a> sayfasından bir <b>OAuth 2.0 İstemci Kimliği (Web uygulaması)</b> oluşturup aşağıdaki yönlendirme adresini ekleyin:</p>
<label>Yetkili Yönlendirme URI'si (Authorized redirect URI)</label>
<code>${callbackUri}</code>
<form method="POST" action="/auth/v1/google-config">
<input type="hidden" name="return_to" value="${authorizeAgain.replace(/"/g, "&quot;")}">
<label>Google Client ID</label>
<input name="client_id" required placeholder="1234567890-xxxx.apps.googleusercontent.com">
<label>Google Client Secret (İsteğe bağlı)</label>
<input name="client_secret" type="password" placeholder="GOCSPX-... (boş bırakılabilir)">
<div class="row">
<a class="back" href="/login">E-posta ile girişe dön</a>
<button class="btn" type="submit">Kaydet ve Google'a Bağlan</button>
</div>
</form></div></body></html>`,
      );
    }

    if (sub === "/google-config" && req.method === "POST") {
      const existingCid = getSetting("GOOGLE_CLIENT_ID");
      const me = currentUserFromReq(req);
      if (existingCid && !isLocalRequest(req) && !(me && isOwnerUserId(me.id))) {
        return sendRedirect(res, "/login");
      }
      const form = await readFormBody(req);
      const cid = String(form.get("client_id") ?? "").trim();
      const csec = String(form.get("client_secret") ?? "").trim();
      const ret = String(form.get("return_to") ?? "/login");
      if (cid) {
        setSetting("GOOGLE_CLIENT_ID", cid);
        setSetting("GOOGLE_CLIENT_SECRET", csec);
      }
      return sendRedirect(res, ret.startsWith("/") ? ret : "/login");
    }

    if (sub === "/callback" && req.method === "GET") {
      const code = url.searchParams.get("code") || "";
      const accessTokenFromQuery = url.searchParams.get("access_token") || "";
      const state = url.searchParams.get("state") || "";
      // Implicit hash fragment bridge when only GOOGLE_CLIENT_ID (no secret) is configured
      if (!code && !accessTokenFromQuery && !state) {
        return sendHtml(
          res,
          200,
          `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Giriş yapılıyor...</title></head><body><script>
const h = new URLSearchParams(location.hash.slice(1));
if (h.get("access_token") && h.get("state")) {
  location.replace("/auth/v1/callback?access_token=" + encodeURIComponent(h.get("access_token")) + "&state=" + encodeURIComponent(h.get("state")));
} else {
  location.replace("/login?error=callback");
}
</script></body></html>`,
        );
      }
      const saved = oauthStates.get(state);
      oauthStates.delete(state);
      if ((!code && !accessTokenFromQuery) || !saved) return sendRedirect(res, "/login?error=callback");

      const clientId = getSetting("GOOGLE_CLIENT_ID");
      const clientSecret = getSetting("GOOGLE_CLIENT_SECRET");
      try {
        let googleAccessToken = accessTokenFromQuery;
        if (!googleAccessToken) {
          const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              code,
              client_id: clientId,
              client_secret: clientSecret,
              redirect_uri: `${saved.reqOrigin}/auth/v1/callback`,
              grant_type: "authorization_code",
            }),
          });
          const tokenJson = await tokenRes.json();
          if (!tokenRes.ok || !tokenJson.access_token) return sendRedirect(res, "/login?error=callback");
          googleAccessToken = tokenJson.access_token;
        }

        const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
          headers: { Authorization: `Bearer ${googleAccessToken}` },
        });
        const info = await infoRes.json();
        const email = String(info.email ?? "").trim().toLowerCase();
        if (!infoRes.ok || !email) return sendRedirect(res, "/login?error=callback");

        let uRow = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
        if (!uRow) {
          const id = randomUUID();
          const created = nowIso();
          const rawName = String(info.name || email.split("@")[0]).trim();
          const claimed = isGekdake(rawName) ? claimOwnerIfUnset(email, req) : email === ownerEmail();
          const displayName = isGekdake(rawName) && !claimed ? `${rawName}_` : rawName;
          const role = claimed ? "admin" : "user";
          db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").run(
            id,
            email,
            `google:${randomUUID()}`,
            created,
          );
          db.prepare(
            "INSERT INTO profiles (id, username, display_name, avatar_url, onboarded, role, created_at) VALUES (?, NULL, ?, ?, 0, ?, ?)",
          ).run(id, displayName, info.picture || null, role, created);
          uRow = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
        }

        const authCode = randomUUID();
        pkceCodes.set(authCode, { userId: uRow.id, codeChallenge: saved.codeChallenge, createdAt: Date.now() });
        const sep = saved.redirectTo.includes("?") ? "&" : "?";
        return sendRedirect(res, `${saved.redirectTo}${sep}code=${encodeURIComponent(authCode)}`);
      } catch {
        return sendRedirect(res, "/login?error=callback");
      }
    }

    if (sub === "/signup" && req.method === "POST") {
      const body = await readJsonBody(req);
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      const meta = body.data && typeof body.data === "object" ? body.data : {};
      if (!email || !email.includes("@")) return sendJson(res, 400, { msg: "Invalid email address.", message: "Invalid email address." });
      if (password.length < 8) return sendJson(res, 400, { msg: "Password too short.", message: "Password too short." });
      if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
        return sendJson(res, 400, { msg: "User already registered", message: "email_taken" });
      }
      const username = meta.username ? String(meta.username).trim().toLowerCase() : null;
      const birthdate = meta.birthdate ? String(meta.birthdate) : null;
      if (birthdate && ageOn(birthdate) < 13) {
        return sendJson(res, 400, { msg: "too_young", message: "too_young" });
      }
      if (username && db.prepare("SELECT 1 FROM profiles WHERE username = ?").get(username)) {
        return sendJson(res, 400, { msg: "username_taken", message: "username_taken" });
      }

      const id = randomUUID();
      const created = nowIso();
      const ownerMatch = isGekdake(username) ? claimOwnerIfUnset(email, req) : email === ownerEmail();
      // Once Gekdake is claimed by the owner, nobody else may register it.
      if (isGekdake(username) && !ownerMatch) {
        return sendJson(res, 400, { msg: "username_taken", message: "username_taken" });
      }
      const role = ownerMatch ? "admin" : "user";
      const display = ownerMatch ? "Gekdake" : username ?? email.split("@")[0];

      db.prepare("INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").run(
        id,
        email,
        hashPassword(password),
        created,
      );
      const onboarded = username && birthdate ? 1 : 0;
      db.prepare(
        "INSERT INTO profiles (id, username, display_name, birthdate, onboarded, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).run(id, username, display, birthdate, onboarded, role, created);

      if (onboarded) {
        ensureUserChannel(id, username, display);
      }

      const uRow = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
      const { session } = makeSession(uRow);
      return sendJson(res, 200, session);
    }

    if (sub === "/token" && req.method === "POST") {
      const grant = url.searchParams.get("grant_type");
      const body = await readJsonBody(req);
      if (grant === "pkce") {
        const authCode = String(body.auth_code ?? "");
        const verifier = String(body.code_verifier ?? "");
        const entry = pkceCodes.get(authCode);
        pkceCodes.delete(authCode);
        if (!entry) return sendJson(res, 400, { error: "invalid_grant", error_description: "Invalid auth code" });
        if (entry.codeChallenge) {
          const computed = createHash("sha256").update(verifier).digest("base64url");
          if (computed !== entry.codeChallenge && verifier !== entry.codeChallenge) {
            return sendJson(res, 400, { error: "invalid_grant", error_description: "PKCE verification failed" });
          }
        }
        const u = db.prepare("SELECT * FROM users WHERE id = ?").get(entry.userId);
        if (!u) return sendJson(res, 400, { error: "invalid_grant", error_description: "User not found" });
        return sendJson(res, 200, makeSession(u).session);
      }
      if (grant === "refresh_token") {
        const claims = verifyJwt(body.refresh_token);
        const u = claims?.sub ? db.prepare("SELECT * FROM users WHERE id = ?").get(claims.sub) : null;
        if (!u) return sendJson(res, 400, { error: "invalid_grant", error_description: "Invalid refresh token" });
        return sendJson(res, 200, makeSession(u).session);
      }
      const email = String(body.email ?? "").trim().toLowerCase();
      const password = String(body.password ?? "");
      let u = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
      if (!u) {
        const cleanHandle = email.includes("@") ? email.split("@")[0] : email;
        const prof = db.prepare("SELECT id FROM profiles WHERE lower(username) = ?").get(cleanHandle);
        if (prof) {
          const cand = db.prepare("SELECT * FROM users WHERE id = ?").get(prof.id);
          if (cand?.password_hash === "CLOUD_HYDRATED" || !email.includes("@")) u = cand;
        }
      }
      if (u && u.password_hash === "CLOUD_HYDRATED" && password.length >= 8) {
        const nextHash = hashPassword(password);
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(nextHash, u.id);
        if (email.includes("@")) {
          db.prepare("UPDATE users SET email = ? WHERE id = ?").run(email, u.id);
          if (isGekdake(email.split("@")[0])) setSetting("OWNER_EMAIL", email);
        }
        u = db.prepare("SELECT * FROM users WHERE id = ?").get(u.id);
      }
      if (!u || !verifyPassword(password, u.password_hash)) {
        return sendJson(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials", message: "Invalid login credentials" });
      }
      const pCheck = db.prepare("SELECT banned FROM profiles WHERE id = ?").get(u.id);
      if (pCheck?.banned) {
        return sendJson(res, 403, { error: "banned", error_description: "Bu hesap yönetici tarafından yasaklandı.", message: "Bu hesap yönetici tarafından yasaklandı." });
      }
      return sendJson(res, 200, makeSession(u).session);
    }

    if (sub === "/user" && req.method === "GET") {
      const me = currentUserFromReq(req);
      if (!me) return sendJson(res, 401, { message: "Unauthorized" });
      return sendJson(res, 200, makeSession(me).user);
    }

    if (sub === "/user" && req.method === "PUT") {
      const me = currentUserFromReq(req);
      if (!me) return sendJson(res, 401, { message: "Unauthorized" });
      const body = await readJsonBody(req);
      if (typeof body.password === "string" && body.password.length >= 8) {
        db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(body.password), me.id);
      }
      if (typeof body.email === "string" && body.email.includes("@")) {
        db.prepare("UPDATE users SET email = ? WHERE id = ?").run(body.email.trim().toLowerCase(), me.id);
      }
      const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(me.id);
      return sendJson(res, 200, { user: makeSession(updated).user });
    }

    if (sub === "/logout") {
      res.writeHead(204, { "access-control-allow-origin": "*" });
      res.end();
      return true;
    }

    return sendJson(res, 200, {});
  }

  // PostgREST RPCs (/rest/v1/rpc/...)
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const fn = url.pathname.slice("/rest/v1/rpc/".length);
    const args = req.method === "GET" ? {} : await readJsonBody(req);
    const me = currentUserFromReq(req);
    const meProfile = me ? db.prepare("SELECT * FROM profiles WHERE id = ?").get(me.id) : null;

    switch (fn) {
      case "is_admin":
        return sendJson(res, 200, meProfile?.role === "admin");

      case "set_feature_flag": {
        if (meProfile?.role !== "admin") return sendRpcError(res, "not_admin", 403);
        const mode = String(args.new_mode ?? args.mode ?? "everyone");
        const key = String(args.flag_key ?? args.key ?? "");
        db.prepare("UPDATE feature_flags SET mode = ?, updated_at = ? WHERE key = ?").run(mode, nowIso(), key);
        return sendJson(res, 200, true);
      }

      case "username_available": {
        const clean = String(args.wanted ?? args.name ?? "").trim().toLowerCase();
        const taken = db.prepare("SELECT id FROM profiles WHERE username = ?").get(clean);
        return sendJson(res, 200, !taken || (me && taken.id === me.id));
      }

      case "complete_signup": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const uname = String(args.username ?? "").trim().toLowerCase();
        const bdate = String(args.birthdate ?? "");
        if (ageOn(bdate) < 13) return sendRpcError(res, "too_young");
        const conflict = db.prepare("SELECT id FROM profiles WHERE username = ? AND id <> ?").get(uname, me.id);
        if (conflict) return sendRpcError(res, "username_taken");
        const meEmail = db.prepare("SELECT email FROM users WHERE id = ?").get(me.id)?.email ?? "";
        const ownerMatch = isGekdake(uname) ? claimOwnerIfUnset(meEmail, req) : isOwnerUserId(me.id);
        if (isGekdake(uname) && !ownerMatch) return sendRpcError(res, "username_taken");
        const shownName = ownerMatch ? "Gekdake" : uname;
        db.prepare(
          "UPDATE profiles SET username = ?, display_name = CASE WHEN ? = 1 THEN 'Gekdake' ELSE COALESCE(NULLIF(display_name,''), ?) END, birthdate = ?, onboarded = 1, role = CASE WHEN ? = 1 THEN 'admin' ELSE role END WHERE id = ?",
        ).run(uname, ownerMatch ? 1 : 0, shownName, bdate, ownerMatch ? 1 : 0, me.id);
        ensureUserChannel(me.id, uname, shownName);
        if (ownerMatch) {
          db.prepare("UPDATE channels SET verified = 1, name = 'Gekdake' WHERE owner_id = ?").run(me.id);
        }
        return sendJson(res, 200, true);
      }

      case "delete_account": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        db.prepare("DELETE FROM videos WHERE owner_id = ?").run(me.id);
        db.prepare("DELETE FROM channels WHERE owner_id = ?").run(me.id);
        db.prepare("DELETE FROM profiles WHERE id = ?").run(me.id);
        db.prepare("DELETE FROM users WHERE id = ?").run(me.id);
        return sendJson(res, 200, true);
      }

      case "channel_handle_available": {
        const h = String(args.wanted ?? args.handle ?? "").trim().toLowerCase().replace(/^@/, "");
        const row = db.prepare("SELECT owner_id FROM channels WHERE handle = ?").get(h);
        return sendJson(res, 200, !row || (me && row.owner_id === me.id));
      }

      case "set_channel_handle": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const h = String(args.new_handle ?? args.handle ?? "").trim().toLowerCase().replace(/^@/, "");
        const meEmail = db.prepare("SELECT email FROM users WHERE id = ?").get(me.id)?.email ?? "";
        const ownerMatch = isGekdake(h) ? claimOwnerIfUnset(meEmail) : isOwnerUserId(me.id);
        if (isGekdake(h) && !ownerMatch) return sendRpcError(res, "handle_taken");
        const conflict = db.prepare("SELECT owner_id FROM channels WHERE handle = ? AND owner_id <> ?").get(h, me.id);
        if (conflict) return sendRpcError(res, "handle_taken");
        const ts = nowIso();
        db.prepare("UPDATE channels SET handle = ?, handle_changed_at = ? WHERE owner_id = ?").run(h, ts, me.id);
        if (ownerMatch) {
          db.prepare("UPDATE profiles SET role = 'admin' WHERE id = ?").run(me.id);
          db.prepare("UPDATE channels SET verified = 1 WHERE owner_id = ?").run(me.id);
        }
        return sendJson(res, 200, [{ handle: h, handle_changed_at: ts }]);
      }

      case "create_upload": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        if (meProfile?.banned) return sendRpcError(res, "banned", 403);
        const ch = ensureUserChannel(me.id, meProfile?.username, meProfile?.display_name);
        const extMap = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv" };
        const ext = extMap[args.mime] ?? "mp4";
        const videoId = randomUUID();
        const key = `uploads/${me.id}/${videoId}/source.${ext}`;
        const ts = nowIso();
        db.prepare(
          `INSERT INTO videos (id, channel_id, owner_id, title, visibility, status, source_key, source_bytes, source_mime, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'public', 'uploading', ?, ?, ?, ?, ?)`,
        ).run(videoId, ch.id, me.id, String(args.title ?? "Untitled").slice(0, 100), key, Number(args.bytes ?? 0), String(args.mime ?? "video/mp4"), ts, ts);
        return sendJson(res, 200, [{ video_id: videoId, source_key: key }]);
      }

      case "complete_direct_upload": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND owner_id = ?").get(args.video_id, me.id);
        if (!v) return sendRpcError(res, "not_found", 404);
        const extMap = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv" };
        const ext = extMap[v.source_mime] ?? "mp4";
        const hlsKey = `direct/${me.id}/${v.id}/source.${ext}`;
        let width = args.width ? Number(args.width) : null;
        let height = args.height ? Number(args.height) : null;
        let durationS = args.duration_s ? Number(args.duration_s) : null;
        let thumbUrl = cleanStorageUrl(args.thumbnail_url ?? v.thumbnail_url);

        // Non-blocking single-thread FFmpeg fallback so low-CPU cloud hosts never stall the event loop
        const videoDiskPath = join(storageRoot, "videos", me.id, v.id, `source.${ext}`);
        if (FFMPEG_BIN && existsSync(videoDiskPath) && !thumbUrl) {
          const thumbDiskDir = join(storageRoot, "thumbnails", me.id, v.id);
          mkdirSync(thumbDiskDir, { recursive: true });
          const thumbFile = join(thumbDiskDir, "thumb-1.webp");
          await new Promise((resolve) => {
            const ff = spawn(
              FFMPEG_BIN,
              [
                "-threads", "1", "-hide_banner", "-loglevel", "error", "-y",
                "-ss", "0.5", "-i", videoDiskPath,
                "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-c:v", "libwebp", "-quality", "80",
                thumbFile,
              ],
              { stdio: "ignore", windowsHide: true },
            );
            const killTimer = setTimeout(() => {
              try { ff.kill(); } catch {}
              resolve();
            }, 8000);
            ff.on("close", () => {
              clearTimeout(killTimer);
              resolve();
            });
            ff.on("error", () => {
              clearTimeout(killTimer);
              resolve();
            });
          });
          if (existsSync(thumbFile)) {
            thumbUrl = `/storage/v1/object/public/thumbnails/${me.id}/${v.id}/thumb-1.webp`;
          }
        }

        const isShort =
          v.short_choice === 1
            ? 1
            : v.short_choice === 0
              ? 0
              : width && height && height > width && durationS && Math.floor(durationS) <= 60
                ? 1
                : 0;
        const vis = ["private", "unlisted", "public"].includes(args.visibility) ? args.visibility : "public";
        const ts = nowIso();
        const rend = width && height ? JSON.stringify([{ name: `${height}p`, width, height }]) : "[]";

        db.prepare(
          `UPDATE videos SET title = ?, description = ?, visibility = ?, status = 'ready',
           hls_key = ?, duration_s = ?, width = ?, height = ?, thumbnail_url = ?, renditions = ?,
           is_short = ?, published_at = COALESCE(published_at, ?), updated_at = ?
           WHERE id = ?`,
        ).run(
          String(args.title ?? v.title).trim().slice(0, 100),
          String(args.description ?? ""),
          vis,
          hlsKey,
          durationS,
          width,
          height,
          thumbUrl,
          rend,
          isShort,
          vis === "public" ? ts : null,
          ts,
          v.id,
        );
        recalcChannelVideoCount(v.channel_id);
        return sendJson(res, 200, "ready");
      }

      case "abandon_upload": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        db.prepare("UPDATE videos SET status = 'failed', error = ?, updated_at = ? WHERE id = ? AND owner_id = ?").run(
          String(args.reason ?? "cancelled"),
          nowIso(),
          args.video_id,
          me.id,
        );
        return sendJson(res, 200, "failed");
      }

      case "set_short_choice": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND (owner_id = ? OR ? = 'admin')").get(args.video_id, me.id, meProfile?.role ?? "user");
        if (!v) return sendRpcError(res, "not_found", 404);
        const choice = args.on ? 1 : 0;
        db.prepare("UPDATE videos SET short_choice = ?, is_short = ? WHERE id = ?").run(choice, choice, v.id);
        return sendJson(res, 200, Boolean(choice));
      }

      case "watch_video": {
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(String(args.video_id ?? "").toLowerCase());
        if (!v) return sendJson(res, 200, []);
        const isOwner = Boolean(me && me.id === v.owner_id);
        if (!isOwner && v.visibility === "private") return sendJson(res, 200, []);
        const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
        if (!ch) return sendJson(res, 200, []);
        return sendJson(res, 200, [
          {
            id: v.id,
            title: v.title,
            description: v.description,
            visibility: v.visibility,
            status: v.status,
            is_owner: isOwner,
            created_at: v.created_at,
            published_at: v.published_at ?? v.created_at,
            duration_s: v.duration_s,
            width: v.width,
            height: v.height,
            views: v.views,
            renditions: parseJsonCol(v.renditions, []),
            thumbnail_url: cleanStorageUrl(v.thumbnail_url),
            hls_key: v.hls_key,
            preview_sprite_key: v.preview_sprite_key,
            channel_id: ch.id,
            channel_handle: ch.handle,
            channel_name: ch.name,
            channel_avatar_url: cleanStorageUrl(ch.avatar_url),
            channel_verified: Boolean(ch.verified),
            channel_subscriber_count: ch.subscriber_count,
          },
        ]);
      }

      case "feed_videos": {
        const kind = String(args.kind ?? "newest");
        const lim = Math.min(Number(args.lim ?? 24), 50);
        let list = db
          .prepare("SELECT * FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL")
          .all();
        if (kind === "channel") list = list.filter((v) => v.channel_id === args.for_channel);
        if (kind === "channel_shorts") list = list.filter((v) => v.channel_id === args.for_channel && v.is_short === 1);
        if (args.exclude_shorts && kind !== "channel_shorts") list = list.filter((v) => v.is_short === 0);
        if (kind === "trending") {
          list.sort((a, b) => b.views - a.views);
        } else {
          list.sort((a, b) => String(b.published_at ?? b.created_at).localeCompare(String(a.published_at ?? a.created_at)));
        }
        return sendJson(res, 200, list.slice(0, lim).map(hydrateVideoFeedRow));
      }

      case "related_videos": {
        const current = db.prepare("SELECT * FROM videos WHERE id = ?").get(args.video_id);
        const all = db
          .prepare("SELECT * FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL AND is_short = 0 AND id <> ?")
          .all(String(args.video_id ?? ""));
        all.sort((a, b) => {
          const sameA = current && a.channel_id === current.channel_id ? 1 : 0;
          const sameB = current && b.channel_id === current.channel_id ? 1 : 0;
          if (sameA !== sameB) return sameB - sameA;
          return b.views - a.views;
        });
        return sendJson(res, 200, all.slice(0, Number(args.lim ?? 12)).map(hydrateVideoFeedRow));
      }

      case "list_shorts": {
        if (args.cursor) return sendJson(res, 200, []);
        const shorts = db
          .prepare("SELECT * FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL AND is_short = 1 ORDER BY published_at DESC LIMIT ?")
          .all(Number(args.lim ?? 12));
        const now = nowIso();
        return sendJson(
          res,
          200,
          shorts.map((v) => {
            const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
            const myRx = me ? db.prepare("SELECT kind FROM reactions WHERE video_id = ? AND user_id = ?").get(v.id, me.id) : null;
            return {
              id: v.id,
              title: v.title,
              duration_s: v.duration_s,
              width: v.width ?? 360,
              height: v.height ?? 640,
              thumbnail_url: cleanStorageUrl(v.thumbnail_url),
              hls_key: v.hls_key,
              published_at: v.published_at ?? v.created_at,
              views: v.views,
              like_count: v.like_count,
              comment_count: v.comment_count,
              comments_mode: v.comments_mode ?? ch?.comments_default ?? "on",
              my_reaction: myRx?.kind ?? null,
              channel_id: ch?.id ?? v.channel_id,
              channel_handle: ch?.handle ?? "channel",
              channel_name: ch?.name ?? "Channel",
              channel_avatar_url: cleanStorageUrl(ch?.avatar_url ?? null),
              channel_verified: Boolean(ch?.verified),
              tier: 0,
              score: v.views + 1,
              as_of: now,
              is_short: true,
            };
          }),
        );
      }

      case "get_short": {
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(args.video_id);
        if (!v) return sendJson(res, 200, []);
        const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
        const myRx = me ? db.prepare("SELECT kind FROM reactions WHERE video_id = ? AND user_id = ?").get(v.id, me.id) : null;
        return sendJson(res, 200, [
          {
            id: v.id,
            title: v.title,
            duration_s: v.duration_s,
            width: v.width ?? 360,
            height: v.height ?? 640,
            thumbnail_url: cleanStorageUrl(v.thumbnail_url),
            hls_key: v.hls_key,
            published_at: v.published_at ?? v.created_at,
            views: v.views,
            like_count: v.like_count,
            comment_count: v.comment_count,
            comments_mode: v.comments_mode ?? ch?.comments_default ?? "on",
            my_reaction: myRx?.kind ?? null,
            channel_id: ch?.id ?? v.channel_id,
            channel_handle: ch?.handle ?? "channel",
            channel_name: ch?.name ?? "Channel",
            channel_avatar_url: cleanStorageUrl(ch?.avatar_url ?? null),
            channel_verified: Boolean(ch?.verified),
            is_short: Boolean(v.is_short),
          },
        ]);
      }

      case "video_engagement": {
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(String(args.video_id ?? "").toLowerCase());
        if (!v) return sendJson(res, 200, []);
        const rx = me ? db.prepare("SELECT kind FROM reactions WHERE video_id = ? AND user_id = ?").get(v.id, me.id) : null;
        const hist = me ? db.prepare("SELECT position_s FROM history WHERE video_id = ? AND user_id = ?").get(v.id, me.id) : null;
        const isOwner = Boolean(me && me.id === v.owner_id);
        const likes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'like'").get(v.id).c;
        const dislikes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'dislike'").get(v.id).c;
        if (v.like_count !== likes || v.dislike_count !== dislikes) {
          db.prepare("UPDATE videos SET like_count = ?, dislike_count = ? WHERE id = ?").run(likes, dislikes, v.id);
        }
        return sendJson(res, 200, [
          {
            like_count: likes,
            dislike_count: isOwner ? dislikes : null,
            my_reaction: rx?.kind ?? null,
            position_s: hist?.position_s ?? null,
            duration_s: v.duration_s,
          },
        ]);
      }

      case "react": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(args.video_id);
        if (!v) return sendRpcError(res, "not_found", 404);
        const kind = args.kind === "like" || args.kind === "dislike" ? args.kind : null;
        if (!kind) {
          db.prepare("DELETE FROM reactions WHERE video_id = ? AND user_id = ?").run(v.id, me.id);
        } else {
          db.prepare(
            "INSERT INTO reactions (video_id, user_id, kind, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(video_id, user_id) DO UPDATE SET kind = excluded.kind",
          ).run(v.id, me.id, kind, nowIso());
        }
        const likes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'like'").get(v.id).c;
        const dislikes = db.prepare("SELECT COUNT(*) AS c FROM reactions WHERE video_id = ? AND kind = 'dislike'").get(v.id).c;
        db.prepare("UPDATE videos SET like_count = ?, dislike_count = ? WHERE id = ?").run(likes, dislikes, v.id);
        return sendJson(res, 200, [{ reaction: kind, like_count: likes, dislike_count: me.id === v.owner_id ? dislikes : null }]);
      }

      case "watch_ping": {
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(args.video_id);
        if (!v) return sendRpcError(res, "not_found", 404);
        const viewerKey = me?.id ?? String(req.headers["x-viewer-key"] ?? "anon");
        const day = new Date().toISOString().slice(0, 10);
        const played = Math.max(0, Number(args.played_s ?? 0));
        const pos = Math.max(0, Number(args.position_s ?? 0));
        if (me && !meProfile?.history_paused) {
          db.prepare(
            "INSERT INTO history (user_id, video_id, position_s, watched_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, video_id) DO UPDATE SET position_s = excluded.position_s, watched_at = excluded.watched_at",
          ).run(me.id, v.id, pos, nowIso());
        }
        const row = db.prepare("SELECT * FROM view_days WHERE viewer_key = ? AND video_id = ? AND day = ?").get(viewerKey, v.id, day);
        const totalPlayed = (row?.played_s ?? 0) + played;
        const threshold = v.is_short ? 3 : Math.min(10, Math.max(1, Math.floor(v.duration_s || 10)));
        let countedNow = false;
        let counted = row?.counted ?? 0;
        if (!counted && totalPlayed >= threshold) {
          counted = 1;
          countedNow = true;
          db.prepare("UPDATE videos SET views = views + 1 WHERE id = ?").run(v.id);
        }
        db.prepare(
          "INSERT INTO view_days (viewer_key, video_id, day, played_s, counted) VALUES (?, ?, ?, ?, ?) ON CONFLICT(viewer_key, video_id, day) DO UPDATE SET played_s = excluded.played_s, counted = excluded.counted",
        ).run(viewerKey, v.id, day, totalPlayed, counted);
        const updatedViews = db.prepare("SELECT views FROM videos WHERE id = ?").get(v.id).views;
        return sendJson(res, 200, [{ counted: countedNow, views: updatedViews }]);
      }

      case "my_history": {
        if (!me) return sendJson(res, 200, []);
        const rows = db
          .prepare("SELECT h.position_s, h.watched_at, v.* FROM history h JOIN videos v ON v.id = h.video_id WHERE h.user_id = ? AND v.deleted_at IS NULL ORDER BY h.watched_at DESC LIMIT ?")
          .all(me.id, Number(args.lim ?? 30));
        return sendJson(
          res,
          200,
          rows.map((r) => {
            const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(r.channel_id);
            return {
              id: r.id,
              title: r.title,
              description: r.description,
              duration_s: r.duration_s,
              thumbnail_url: r.thumbnail_url,
              hls_key: r.hls_key,
              views: r.views,
              position_s: r.position_s,
              watched_at: r.watched_at,
              channel_id: ch?.id ?? r.channel_id,
              channel_handle: ch?.handle ?? "channel",
              channel_name: ch?.name ?? "Channel",
            };
          }),
        );
      }

      case "my_progress": {
        if (!me) return sendJson(res, 200, []);
        const ids = Array.isArray(args.video_ids) ? args.video_ids : [];
        const out = [];
        for (const vid of ids) {
          const r = db
            .prepare("SELECT h.video_id, h.position_s, v.duration_s FROM history h JOIN videos v ON v.id = h.video_id WHERE h.user_id = ? AND h.video_id = ?")
            .get(me.id, vid);
          if (r) out.push(r);
        }
        return sendJson(res, 200, out);
      }

      case "history_paused":
        return sendJson(res, 200, Boolean(meProfile?.history_paused));

      case "set_history_paused": {
        const paused = Boolean(args.on ?? args.paused);
        if (me) db.prepare("UPDATE profiles SET history_paused = ? WHERE id = ?").run(paused ? 1 : 0, me.id);
        return sendJson(res, 200, paused);
      }

      case "clear_history":
        if (me) db.prepare("DELETE FROM history WHERE user_id = ?").run(me.id);
        return sendJson(res, 200, true);

      case "remove_from_history":
        if (me) db.prepare("DELETE FROM history WHERE user_id = ? AND video_id = ?").run(me.id, args.video_id);
        return sendJson(res, 200, true);

      case "comments_info": {
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(String(args.video_id ?? "").toLowerCase());
        if (!v) return sendJson(res, 200, []);
        const isOwner = Boolean(me && me.id === v.owner_id);
        if (v.status !== "ready" || (v.visibility === "private" && !isOwner)) return sendJson(res, 200, []);
        const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
        const liveCount = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE video_id = ? AND deleted = 0").get(v.id).c;
        if (v.comment_count !== liveCount) {
          db.prepare("UPDATE videos SET comment_count = ? WHERE id = ?").run(liveCount, v.id);
        }
        return sendJson(res, 200, [
          {
            comment_count: liveCount,
            mode: v.comments_mode ?? ch?.comments_default ?? "on",
            is_owner: isOwner,
          },
        ]);
      }

      case "list_comments":
      case "comments_since":
      case "list_replies": {
        const hydrateCard = (c, vRow) => {
          const deleted = Boolean(c.deleted);
          if (deleted) {
            return {
              id: c.id,
              video_id: c.video_id,
              parent_id: c.parent_id,
              reply_to_handle: null,
              body: null,
              like_count: c.like_count,
              reply_count: c.reply_count,
              pinned: false,
              hearted: false,
              deleted: true,
              edited_at: c.edited_at,
              created_at: c.created_at,
              author_handle: null,
              author_name: null,
              author_avatar_url: null,
              author_verified: false,
              by_owner: false,
              mine: Boolean(me && c.user_id === me.id),
              liked: false,
            };
          }
          const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(c.user_id);
          const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(c.user_id);
          const liked = me ? Boolean(db.prepare("SELECT 1 FROM comment_likes WHERE comment_id = ? AND user_id = ?").get(c.id, me.id)) : false;
          return {
            id: c.id,
            video_id: c.video_id,
            parent_id: c.parent_id,
            reply_to_handle: c.reply_to_handle,
            body: c.body,
            like_count: c.like_count,
            reply_count: c.reply_count,
            pinned: Boolean(c.pinned),
            hearted: Boolean(c.hearted),
            deleted: false,
            edited_at: c.edited_at,
            created_at: c.created_at,
            author_handle: ch?.handle ?? p?.username ?? "user",
            author_name: ch?.name || p?.display_name || p?.username || "Kullanıcı",
            author_avatar_url: cleanStorageUrl(ch?.avatar_url ?? p?.avatar_url ?? null),
            author_verified: Boolean(ch?.verified),
            by_owner: Boolean(vRow && c.user_id === vRow.owner_id),
            mine: Boolean(me && c.user_id === me.id),
            liked,
          };
        };

        const cursor = args.cursor && typeof args.cursor === "object" ? args.cursor : null;
        const cmpDesc = (a, b) => {
          const dt = Date.parse(b.created_at) - Date.parse(a.created_at);
          if (dt !== 0) return dt;
          return b.id.toLowerCase().localeCompare(a.id.toLowerCase());
        };
        const cmpAsc = (a, b) => -cmpDesc(a, b);

        if (fn === "list_replies") {
          const parent = db.prepare("SELECT * FROM comments WHERE id = ? AND parent_id IS NULL").get(String(args.parent_id ?? "").toLowerCase());
          if (!parent) return sendJson(res, 200, []);
          const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(parent.video_id);
          if (!v) return sendJson(res, 200, []);
          const ch = db.prepare("SELECT comments_default FROM channels WHERE id = ?").get(v.channel_id);
          if ((v.comments_mode ?? ch?.comments_default ?? "on") === "off") return sendJson(res, 200, []);
          const lim = Math.min(Math.max(Number(args.lim ?? 10), 1), 50);
          let rows = db.prepare("SELECT * FROM comments WHERE parent_id = ? AND deleted = 0").all(parent.id);
          rows.sort(cmpAsc);
          if (cursor?.at) {
            const cTime = Date.parse(cursor.at);
            const cId = String(cursor.id ?? "").toLowerCase();
            rows = rows.filter((r) => {
              const dt = Date.parse(r.created_at) - cTime;
              return dt > 0 || (dt === 0 && r.id.toLowerCase() > cId);
            });
          }
          return sendJson(res, 200, rows.slice(0, lim).map((r) => hydrateCard(r, v)));
        }

        const vid = String(args.video_id ?? "").toLowerCase();
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(vid);
        if (!v) return sendJson(res, 200, []);
        const ch = db.prepare("SELECT comments_default FROM channels WHERE id = ?").get(v.channel_id);
        if ((v.comments_mode ?? ch?.comments_default ?? "on") === "off") return sendJson(res, 200, []);

        if (fn === "comments_since") {
          const lim = Math.min(Math.max(Number(args.lim ?? 50), 1), 100);
          let rows = db.prepare("SELECT * FROM comments WHERE video_id = ? AND parent_id IS NULL AND deleted = 0").all(v.id);
          if (cursor?.at) {
            const cTime = Date.parse(cursor.at);
            const cId = String(cursor.id ?? "").toLowerCase();
            rows = rows.filter((r) => {
              const dt = Date.parse(r.created_at) - cTime;
              return dt > 0 || (dt === 0 && r.id.toLowerCase() > cId);
            });
          }
          rows.sort(cmpDesc);
          return sendJson(res, 200, rows.slice(0, lim).map((r) => hydrateCard(r, v)));
        }

        const sort = args.sort ?? "top";
        if (sort !== "top" && sort !== "newest") return sendRpcError(res, "bad_sort", 400);
        const lim = Math.min(Math.max(Number(args.lim ?? 20), 1), 50);
        const pinnedRows = !cursor
          ? db.prepare("SELECT * FROM comments WHERE video_id = ? AND parent_id IS NULL AND pinned = 1 AND deleted = 0").all(v.id)
          : [];
        let rows = db
          .prepare("SELECT * FROM comments WHERE video_id = ? AND parent_id IS NULL AND pinned = 0 AND (deleted = 0 OR reply_count > 0)")
          .all(v.id);

        if (sort === "newest") {
          rows.sort(cmpDesc);
          if (cursor?.at) {
            const cTime = Date.parse(cursor.at);
            const cId = String(cursor.id ?? "ffffffff-ffff-ffff-ffff-ffffffffffff").toLowerCase();
            rows = rows.filter((r) => {
              const dt = Date.parse(r.created_at) - cTime;
              return dt < 0 || (dt === 0 && r.id.toLowerCase() < cId);
            });
          }
        } else {
          rows.sort((a, b) => b.like_count - a.like_count || cmpDesc(a, b));
          if (cursor?.at) {
            const cLikes = Number(cursor.likes ?? 0);
            const cTime = Date.parse(cursor.at);
            const cId = String(cursor.id ?? "ffffffff-ffff-ffff-ffff-ffffffffffff").toLowerCase();
            rows = rows.filter((r) => {
              if (r.like_count !== cLikes) return r.like_count < cLikes;
              const dt = Date.parse(r.created_at) - cTime;
              return dt < 0 || (dt === 0 && r.id.toLowerCase() < cId);
            });
          }
        }
        return sendJson(res, 200, [...pinnedRows, ...rows.slice(0, lim)].map((r) => hydrateCard(r, v)));
      }

      case "post_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        if (meProfile?.banned) return sendRpcError(res, "banned", 403);
        if (!meProfile?.onboarded) return sendRpcError(res, "not_onboarded", 403);
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(String(args.video_id ?? "").toLowerCase());
        if (!v || v.status !== "ready") return sendRpcError(res, "not_found", 404);
        if (v.visibility === "private" && v.owner_id !== me.id) return sendRpcError(res, "not_found", 404);
        const vCh = db.prepare("SELECT comments_default FROM channels WHERE id = ?").get(v.channel_id);
        const mode = v.comments_mode ?? vCh?.comments_default ?? "on";
        if (mode === "off") return sendRpcError(res, "comments_disabled", 403);
        if (mode === "held" && v.owner_id !== me.id) return sendRpcError(res, "comments_held", 403);
        const body = String(args.body ?? "")
          .replace(/\r\n/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");
        if (!body) return sendRpcError(res, "bad_body", 400);
        if ([...body].length > 2000) return sendRpcError(res, "body_too_long", 400);
        const blockedList = db.prepare("SELECT word FROM blocked_words").all().map((r) => String(r.word).toLowerCase());
        if (blockedList.some((w) => w && body.toLowerCase().includes(w))) {
          return sendRpcError(res, "blocked_words", 400);
        }
        const id = randomUUID();
        const ts = nowIso();
        let parentId = args.parent_id ? String(args.parent_id).toLowerCase() : null;
        let replyToHandle = null;
        if (parentId) {
          const parent = db.prepare("SELECT * FROM comments WHERE id = ?").get(parentId);
          if (!parent || parent.video_id !== v.id) return sendRpcError(res, "bad_parent", 400);
          if (parent.parent_id) {
            const targetCh = db.prepare("SELECT handle FROM channels WHERE owner_id = ?").get(parent.user_id);
            replyToHandle = targetCh?.handle ?? null;
            parentId = parent.parent_id;
          }
          const top = db.prepare("SELECT * FROM comments WHERE id = ?").get(parentId);
          if (!top || (top.deleted && top.reply_count === 0)) return sendRpcError(res, "bad_parent", 400);
        }
        db.prepare(
          "INSERT INTO comments (id, video_id, user_id, parent_id, reply_to_handle, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(id, v.id, me.id, parentId, replyToHandle, body, ts);
        if (parentId) {
          const rc = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE parent_id = ? AND deleted = 0").get(parentId).c;
          db.prepare("UPDATE comments SET reply_count = ? WHERE id = ?").run(rc, parentId);
        }
        const totalComments = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE video_id = ? AND deleted = 0").get(v.id).c;
        db.prepare("UPDATE videos SET comment_count = ? WHERE id = ?").run(totalComments, v.id);
        const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(me.id);
        return sendJson(res, 200, [
          {
            id,
            video_id: v.id,
            parent_id: parentId,
            reply_to_handle: replyToHandle,
            body,
            like_count: 0,
            reply_count: 0,
            pinned: false,
            hearted: false,
            deleted: false,
            edited_at: null,
            created_at: ts,
            author_handle: ch?.handle ?? meProfile?.username ?? "user",
            author_name: ch?.name || meProfile?.display_name || meProfile?.username || "Kullanıcı",
            author_avatar_url: cleanStorageUrl(ch?.avatar_url ?? meProfile?.avatar_url ?? null),
            author_verified: Boolean(ch?.verified),
            by_owner: me.id === v.owner_id,
            mine: true,
            liked: false,
          },
        ]);
      }

      case "edit_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const cid = String(args.comment_id ?? "").toLowerCase();
        const c = db.prepare("SELECT * FROM comments WHERE id = ?").get(cid);
        if (!c || c.deleted) return sendRpcError(res, "not_found", 404);
        if (c.user_id !== me.id) return sendRpcError(res, "not_allowed", 403);
        const body = String(args.body ?? "")
          .replace(/\r\n/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, "");
        if (!body) return sendRpcError(res, "bad_body", 400);
        if ([...body].length > 2000) return sendRpcError(res, "body_too_long", 400);
        const blockedList = db.prepare("SELECT word FROM blocked_words").all().map((r) => String(r.word).toLowerCase());
        if (blockedList.some((w) => w && body.toLowerCase().includes(w))) {
          return sendRpcError(res, "blocked_words", 400);
        }
        const editedAt = c.body === body ? c.edited_at : nowIso();
        db.prepare("UPDATE comments SET body = ?, edited_at = ? WHERE id = ?").run(body, editedAt, c.id);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(c.video_id);
        const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(me.id);
        const liked = Boolean(db.prepare("SELECT 1 FROM comment_likes WHERE comment_id = ? AND user_id = ?").get(c.id, me.id));
        return sendJson(res, 200, [
          {
            id: c.id,
            video_id: c.video_id,
            parent_id: c.parent_id,
            reply_to_handle: c.reply_to_handle,
            body,
            like_count: c.like_count,
            reply_count: c.reply_count,
            pinned: Boolean(c.pinned),
            hearted: Boolean(c.hearted),
            deleted: false,
            edited_at: editedAt,
            created_at: c.created_at,
            author_handle: ch?.handle ?? meProfile?.username ?? "user",
            author_name: ch?.name || meProfile?.display_name || meProfile?.username || "Kullanıcı",
            author_avatar_url: cleanStorageUrl(ch?.avatar_url ?? meProfile?.avatar_url ?? null),
            author_verified: Boolean(ch?.verified),
            by_owner: Boolean(v && me.id === v.owner_id),
            mine: true,
            liked,
          },
        ]);
      }

      case "delete_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const c = db.prepare("SELECT * FROM comments WHERE id = ?").get(String(args.comment_id ?? "").toLowerCase());
        if (!c || c.deleted) return sendRpcError(res, "not_found", 404);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(c.video_id);
        if (c.user_id !== me.id && (!v || v.owner_id !== me.id)) return sendRpcError(res, "not_allowed", 403);
        db.prepare("UPDATE comments SET deleted = 1, body = '', pinned = 0, hearted = 0 WHERE id = ?").run(c.id);
        if (c.parent_id) {
          const rc = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE parent_id = ? AND deleted = 0").get(c.parent_id).c;
          db.prepare("UPDATE comments SET reply_count = ? WHERE id = ?").run(rc, c.parent_id);
        }
        const totalComments = db.prepare("SELECT COUNT(*) AS c FROM comments WHERE video_id = ? AND deleted = 0").get(c.video_id).c;
        db.prepare("UPDATE videos SET comment_count = ? WHERE id = ?").run(totalComments, c.video_id);
        return sendJson(res, 200, true);
      }

      case "like_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const cid = String(args.comment_id ?? "").toLowerCase();
        const c = db.prepare("SELECT * FROM comments WHERE id = ?").get(cid);
        if (!c || c.deleted) return sendRpcError(res, "not_found", 404);
        const already = Boolean(db.prepare("SELECT 1 FROM comment_likes WHERE comment_id = ? AND user_id = ?").get(c.id, me.id));
        const want = args.on === null || args.on === undefined ? !already : Boolean(args.on);
        if (want) {
          db.prepare("INSERT OR IGNORE INTO comment_likes (comment_id, user_id) VALUES (?, ?)").run(c.id, me.id);
        } else {
          db.prepare("DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?").run(c.id, me.id);
        }
        const cnt = db.prepare("SELECT COUNT(*) AS c FROM comment_likes WHERE comment_id = ?").get(c.id).c;
        db.prepare("UPDATE comments SET like_count = ? WHERE id = ?").run(cnt, c.id);
        return sendJson(res, 200, [{ liked: want, like_count: cnt }]);
      }

      case "pin_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const c = db.prepare("SELECT * FROM comments WHERE id = ?").get(String(args.comment_id ?? "").toLowerCase());
        if (!c || c.deleted) return sendRpcError(res, "not_found", 404);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(c.video_id);
        if (!v || v.owner_id !== me.id || c.parent_id !== null) return sendRpcError(res, "not_allowed", 403);
        const want = args.on === null || args.on === undefined ? true : Boolean(args.on);
        if (want) {
          db.prepare("UPDATE comments SET pinned = 0 WHERE video_id = ? AND id <> ?").run(c.video_id, c.id);
          db.prepare("UPDATE comments SET pinned = 1 WHERE id = ?").run(c.id);
        } else {
          db.prepare("UPDATE comments SET pinned = 0 WHERE id = ?").run(c.id);
        }
        return sendJson(res, 200, want);
      }

      case "heart_comment": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const c = db.prepare("SELECT * FROM comments WHERE id = ?").get(String(args.comment_id ?? "").toLowerCase());
        if (!c || c.deleted) return sendRpcError(res, "not_found", 404);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(c.video_id);
        if (!v || v.owner_id !== me.id) return sendRpcError(res, "not_allowed", 403);
        const want = args.on === null || args.on === undefined ? true : Boolean(args.on);
        db.prepare("UPDATE comments SET hearted = ? WHERE id = ?").run(want ? 1 : 0, c.id);
        return sendJson(res, 200, want);
      }

      case "set_comments_mode": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const mode = args.mode === null || args.mode === undefined ? null : String(args.mode);
        if (mode !== null && !["on", "off", "held"].includes(mode)) return sendRpcError(res, "bad_mode", 400);
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND owner_id = ?").get(String(args.video_id ?? "").toLowerCase(), me.id);
        if (!v) return sendRpcError(res, "not_found", 404);
        db.prepare("UPDATE videos SET comments_mode = ? WHERE id = ?").run(mode, v.id);
        const ch = db.prepare("SELECT comments_default FROM channels WHERE id = ?").get(v.channel_id);
        return sendJson(res, 200, mode ?? ch?.comments_default ?? "on");
      }

      case "set_channel_comments_default": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const mode = String(args.mode ?? "");
        if (!["on", "off", "held"].includes(mode)) return sendRpcError(res, "bad_mode", 400);
        const info = db.prepare("UPDATE channels SET comments_default = ? WHERE owner_id = ?").run(mode, me.id);
        if (!info.changes) return sendRpcError(res, "not_found", 404);
        return sendJson(res, 200, mode);
      }

      case "subscribe":
      case "unsubscribe":
      case "set_notify": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(args.channel_id);
        if (!ch) return sendRpcError(res, "not_found", 404);
        if (ch.owner_id === me.id) return sendRpcError(res, "own_channel");
        if (fn === "subscribe") {
          db.prepare("INSERT OR IGNORE INTO subscriptions (user_id, channel_id, notify, created_at) VALUES (?, ?, 1, ?)").run(
            me.id,
            ch.id,
            nowIso(),
          );
        } else if (fn === "unsubscribe") {
          db.prepare("DELETE FROM subscriptions WHERE user_id = ? AND channel_id = ?").run(me.id, ch.id);
        } else {
          db.prepare("UPDATE subscriptions SET notify = ? WHERE user_id = ? AND channel_id = ?").run(args.on ? 1 : 0, me.id, ch.id);
        }
        const subRow = db.prepare("SELECT * FROM subscriptions WHERE user_id = ? AND channel_id = ?").get(me.id, ch.id);
        const extra = db.prepare("SELECT COUNT(*) AS c FROM subscriptions WHERE channel_id = ?").get(ch.id).c;
        db.prepare("UPDATE channels SET subscriber_count = ? WHERE id = ?").run(extra, ch.id);
        return sendJson(res, 200, [{ subscribed: Boolean(subRow), notify: Boolean(subRow?.notify), subscriber_count: extra }]);
      }

      case "my_subscriptions": {
        if (!me) return sendJson(res, 200, []);
        const rows = db
          .prepare("SELECT s.notify, c.* FROM subscriptions s JOIN channels c ON c.id = s.channel_id WHERE s.user_id = ? ORDER BY c.name ASC")
          .all(me.id);
        return sendJson(
          res,
          200,
          rows.map((r) => ({
            channel_id: r.id,
            handle: r.handle,
            name: r.name,
            avatar_url: r.avatar_url,
            subscriber_count: r.subscriber_count,
            notify: Boolean(r.notify),
          })),
        );
      }

      case "subscriptions_feed": {
        if (!me) return sendJson(res, 200, []);
        const sql = args.only_notify
          ? "SELECT v.* FROM videos v JOIN subscriptions s ON s.channel_id = v.channel_id WHERE s.user_id = ? AND s.notify = 1 AND v.visibility = 'public' AND v.status = 'ready' AND v.deleted_at IS NULL ORDER BY v.published_at DESC LIMIT ?"
          : "SELECT v.* FROM videos v JOIN subscriptions s ON s.channel_id = v.channel_id WHERE s.user_id = ? AND v.visibility = 'public' AND v.status = 'ready' AND v.deleted_at IS NULL ORDER BY v.published_at DESC LIMIT ?";
        const list = db.prepare(sql).all(me.id, Number(args.lim ?? 24));
        return sendJson(res, 200, list.map(hydrateVideoFeedRow));
      }

      case "search_videos": {
        const q = String(args.q ?? "").trim().toLowerCase();
        const all = db
          .prepare("SELECT * FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL")
          .all()
          .filter((v) => v.title.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
        return sendJson(
          res,
          200,
          all.slice(0, Number(args.lim ?? 20)).map((v, idx) => ({
            ...hydrateVideoFeedRow(v),
            description: v.description,
            sort_key: 1000 - idx,
          })),
        );
      }

      case "search_channels": {
        const q = String(args.q ?? "").trim().toLowerCase();
        const chs = db
          .prepare("SELECT * FROM channels")
          .all()
          .filter((c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q));
        return sendJson(
          res,
          200,
          chs.slice(0, Number(args.lim ?? 5)).map((c) => ({
            id: c.id,
            handle: c.handle,
            name: c.name,
            description: c.description,
            avatar_url: c.avatar_url,
            subscriber_count: c.subscriber_count,
            video_count: c.video_count,
          })),
        );
      }

      case "search_suggest": {
        const q = String(args.q ?? "").trim().toLowerCase();
        const vids = db
          .prepare("SELECT title FROM videos WHERE visibility = 'public' AND status = 'ready' AND deleted_at IS NULL")
          .all()
          .filter((v) => v.title.toLowerCase().includes(q))
          .slice(0, Number(args.lim ?? 10))
          .map((v) => ({ suggestion: v.title }));
        return sendJson(res, 200, vids);
      }

      case "studio_overview": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const ch = ensureUserChannel(me.id, meProfile?.username, meProfile?.display_name);
        const vids = db.prepare("SELECT * FROM videos WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC").all(me.id);
        const trashCount = db.prepare("SELECT COUNT(*) AS c FROM videos WHERE owner_id = ? AND deleted_at IS NOT NULL").get(me.id).c;
        const totals = vids.reduce(
          (acc, v) => ({
            views: acc.views + v.views,
            likes: acc.likes + v.like_count,
            comments: acc.comments + v.comment_count,
          }),
          { views: 0, likes: 0, comments: 0 },
        );
        const latest = vids[0] ?? null;
        return sendJson(res, 200, {
          channel: { id: ch.id, handle: ch.handle, name: ch.name, avatar_url: ch.avatar_url, subscriber_count: ch.subscriber_count },
          totals: { ...totals, videos: vids.length, subscribers: ch.subscriber_count, watch_time_s: totals.views * 35 },
          last_28d: { views: totals.views, watch_time_s: totals.views * 35 },
          latest: latest
            ? {
                id: latest.id,
                title: latest.title,
                status: latest.status,
                visibility: latest.visibility,
                views: latest.views,
                like_count: latest.like_count,
                comment_count: latest.comment_count,
                thumbnail_url: latest.thumbnail_url,
                thumbnail_name: latest.thumbnail_name,
                created_at: latest.created_at,
                published_at: latest.published_at,
                is_short: Boolean(latest.is_short),
              }
            : null,
          trash_count: trashCount,
        });
      }

      case "studio_videos": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const sql = args.trash
          ? "SELECT * FROM videos WHERE owner_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC"
          : "SELECT * FROM videos WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC";
        const list = db.prepare(sql).all(me.id);
        return sendJson(
          res,
          200,
          list.map((v) => ({
            id: v.id,
            title: v.title,
            description: v.description,
            visibility: v.visibility,
            status: v.status,
            duration_s: v.duration_s,
            views: v.views,
            like_count: v.like_count,
            dislike_count: v.dislike_count,
            comment_count: v.comment_count,
            comments_mode: v.comments_mode,
            tags: parseJsonCol(v.tags, []),
            thumbnail_url: v.thumbnail_url,
            thumbnail_name: v.thumbnail_name,
            hls_key: v.hls_key,
            is_short: Boolean(v.is_short),
            short_choice: v.short_choice === null ? null : Boolean(v.short_choice),
            error: v.error,
            created_at: v.created_at,
            published_at: v.published_at,
            deleted_at: v.deleted_at,
            purge_at: v.deleted_at ? new Date(Date.parse(v.deleted_at) + 30 * 86400_000).toISOString() : null,
          })),
        );
      }

      case "update_video": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const v = db.prepare("SELECT * FROM videos WHERE id = ? AND owner_id = ?").get(args.video_id, me.id);
        if (!v) return sendRpcError(res, "not_found", 404);
        const vis = ["private", "unlisted", "public"].includes(args.visibility) ? args.visibility : v.visibility;
        const ts = nowIso();
        db.prepare(
          "UPDATE videos SET title = ?, description = ?, visibility = ?, tags = ?, published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?",
        ).run(
          String(args.title ?? v.title).trim().slice(0, 100),
          String(args.description ?? v.description),
          vis,
          JSON.stringify(Array.isArray(args.tags) ? args.tags : []),
          vis === "public" ? ts : null,
          ts,
          v.id,
        );
        recalcChannelVideoCount(v.channel_id);
        return sendJson(res, 200, true);
      }

      case "set_video_thumbnail": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        db.prepare("UPDATE videos SET thumbnail_name = ?, thumbnail_url = COALESCE(?, thumbnail_url), updated_at = ? WHERE id = ? AND owner_id = ?").run(
          args.name ?? null,
          args.url ?? null,
          nowIso(),
          args.video_id,
          me.id,
        );
        return sendJson(res, 200, true);
      }

      case "studio_bulk": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const isAdmin = meProfile?.role === "admin";
        const ids = Array.isArray(args.video_ids) ? args.video_ids : [];
        let changed = 0;
        const ts = nowIso();
        for (const id of ids) {
          const v = isAdmin
            ? db.prepare("SELECT * FROM videos WHERE id = ?").get(id)
            : db.prepare("SELECT * FROM videos WHERE id = ? AND owner_id = ?").get(id, me.id);
          if (!v) continue;
          if (args.action === "trash" || args.action === "delete") {
            db.prepare("UPDATE videos SET deleted_at = ?, trash_visibility = visibility, visibility = 'private' WHERE id = ?").run(ts, id);
          } else if (args.action === "restore") {
            db.prepare("UPDATE videos SET deleted_at = NULL, visibility = COALESCE(trash_visibility, 'private'), trash_visibility = NULL WHERE id = ?").run(id);
          } else if (args.action === "visibility" && ["private", "unlisted", "public"].includes(args.visibility)) {
            db.prepare("UPDATE videos SET visibility = ? WHERE id = ? AND deleted_at IS NULL").run(args.visibility, id);
          }
          recalcChannelVideoCount(v.channel_id);
          changed++;
        }
        return sendJson(res, 200, changed);
      }

      case "delete_video_any": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(String(args.video_id ?? "").toLowerCase());
        if (!v) return sendRpcError(res, "not_found", 404);
        if (v.owner_id !== me.id && meProfile?.role !== "admin") return sendRpcError(res, "not_allowed", 403);
        db.prepare("DELETE FROM comments WHERE video_id = ?").run(v.id);
        db.prepare("DELETE FROM reactions WHERE video_id = ?").run(v.id);
        db.prepare("DELETE FROM videos WHERE id = ?").run(v.id);
        recalcChannelVideoCount(v.channel_id);
        return sendJson(res, 200, true);
      }

      case "admin_dashboard_data": {
        if (meProfile?.role !== "admin") return sendRpcError(res, "not_admin", 403);
        const usersList = db.prepare("SELECT p.id, p.username, p.display_name, p.avatar_url, p.role, p.banned, p.created_at FROM profiles p ORDER BY p.created_at ASC").all().map((p) => {
          const ch = db.prepare("SELECT id, handle, name, verified, subscriber_count, video_count FROM channels WHERE owner_id = ?").get(p.id);
          return {
            id: p.id,
            username: p.username ?? ch?.handle ?? "user",
            displayName: ch?.name || p.display_name || p.username || "Kullanıcı",
            handle: ch?.handle ?? p.username ?? "user",
            avatarUrl: cleanStorageUrl(p.avatar_url),
            isAdmin: p.role === "admin",
            isFounder: isOwnerUserId(p.id) || isGekdake(ch?.handle ?? p.username),
            verified: Boolean(ch?.verified),
            banned: Boolean(p.banned),
            subscriberCount: ch?.subscriber_count ?? 0,
            videoCount: ch?.video_count ?? 0,
            createdAt: p.created_at,
          };
        });
        const videosList = db.prepare("SELECT * FROM videos WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 100").all().map((v) => {
          const ch = db.prepare("SELECT handle, name, verified FROM channels WHERE id = ?").get(v.channel_id);
          return {
            id: v.id,
            title: v.title,
            visibility: v.visibility,
            isShort: Boolean(v.is_short),
            views: v.views,
            likes: v.like_count,
            comments: v.comment_count,
            thumbnailUrl: cleanStorageUrl(v.thumbnail_url),
            channelHandle: ch?.handle ?? "user",
            channelName: ch?.name ?? "Kanal",
            channelVerified: Boolean(ch?.verified),
            createdAt: v.created_at,
          };
        });
        const commentsList = db.prepare("SELECT c.*, v.title AS video_title FROM comments c JOIN videos v ON v.id = c.video_id WHERE c.deleted = 0 ORDER BY c.created_at DESC LIMIT 100").all().map((c) => {
          const ch = db.prepare("SELECT handle, name FROM channels WHERE owner_id = ?").get(c.user_id);
          const p = db.prepare("SELECT username, display_name FROM profiles WHERE id = ?").get(c.user_id);
          return {
            id: c.id,
            videoId: c.video_id,
            videoTitle: c.video_title,
            body: c.body,
            authorHandle: ch?.handle ?? p?.username ?? "user",
            authorName: ch?.name || p?.display_name || "Kullanıcı",
            createdAt: c.created_at,
          };
        });
        const wordsList = db.prepare("SELECT word, created_at FROM blocked_words ORDER BY word ASC").all();
        return sendJson(res, 200, { users: usersList, videos: videosList, comments: commentsList, blockedWords: wordsList });
      }

      case "admin_manage_action": {
        if (meProfile?.role !== "admin") return sendRpcError(res, "not_admin", 403);
        const act = String(args.action ?? "");
        if (act === "set_role" || act === "set_banned" || act === "set_verified") {
          const targetHandle = String(args.handle ?? "").trim().replace(/^@/, "").toLowerCase();
          const ch = db.prepare("SELECT * FROM channels WHERE lower(handle) = ?").get(targetHandle);
          const p = ch
            ? db.prepare("SELECT * FROM profiles WHERE id = ?").get(ch.owner_id)
            : db.prepare("SELECT * FROM profiles WHERE lower(username) = ?").get(targetHandle);
          if (!p) return sendRpcError(res, "not_found", 404);
          const targetFounder = isOwnerUserId(p.id) || isGekdake(ch?.handle ?? p.username);
          if (act === "set_role") {
            if (targetFounder && !args.on) return sendRpcError(res, "founder_protected", 403);
            db.prepare("UPDATE profiles SET role = ? WHERE id = ?").run(args.on ? "admin" : "user", p.id);
          } else if (act === "set_banned") {
            if (targetFounder) return sendRpcError(res, "founder_protected", 403);
            db.prepare("UPDATE profiles SET banned = ? WHERE id = ?").run(args.on ? 1 : 0, p.id);
            if (args.on) {
              db.prepare("UPDATE videos SET visibility = 'private' WHERE owner_id = ?").run(p.id);
              if (ch) recalcChannelVideoCount(ch.id);
            }
          } else if (act === "set_verified") {
            if (targetFounder && !args.on) return sendRpcError(res, "founder_protected", 403);
            const ensured = ch ?? ensureUserChannel(p.id, p.username, p.display_name);
            db.prepare("UPDATE channels SET verified = ? WHERE id = ?").run(args.on ? 1 : 0, ensured.id);
          }
          return sendJson(res, 200, true);
        }
        if (act === "toggle_short") {
          const v = db.prepare("SELECT * FROM videos WHERE id = ?").get(String(args.video_id ?? ""));
          if (!v) return sendRpcError(res, "not_found", 404);
          const next = args.on ? 1 : 0;
          db.prepare("UPDATE videos SET is_short = ?, short_choice = ? WHERE id = ?").run(next, next, v.id);
          return sendJson(res, 200, true);
        }
        if (act === "add_word") {
          const w = String(args.word ?? "").trim().toLowerCase();
          if (w) db.prepare("INSERT OR IGNORE INTO blocked_words (word, created_at) VALUES (?, ?)").run(w, nowIso());
          return sendJson(res, 200, true);
        }
        if (act === "remove_word") {
          const w = String(args.word ?? "").trim().toLowerCase();
          db.prepare("DELETE FROM blocked_words WHERE word = ?").run(w);
          return sendJson(res, 200, true);
        }
        return sendRpcError(res, "bad_action", 400);
      }

      case "studio_comments": {
        if (!me) return sendJson(res, 200, []);
        const lim = Math.min(Math.max(Number(args.lim ?? 50), 1), 50);
        const ownerCh = db.prepare("SELECT comments_default FROM channels WHERE owner_id = ?").get(me.id);
        const rows = db
          .prepare(
            "SELECT c.*, v.title AS video_title, v.owner_id AS video_owner_id FROM comments c JOIN videos v ON v.id = c.video_id WHERE v.owner_id = ? AND c.deleted = 0 ORDER BY c.created_at DESC LIMIT ?",
          )
          .all(me.id, lim);
        return sendJson(
          res,
          200,
          rows.map((c) => {
            const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(c.user_id);
            const ch = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(c.user_id);
            return {
              id: c.id,
              video_id: c.video_id,
              video_title: c.video_title,
              parent_id: c.parent_id,
              body: c.body,
              like_count: c.like_count,
              reply_count: c.reply_count,
              pinned: Boolean(c.pinned),
              hearted: Boolean(c.hearted),
              created_at: c.created_at,
              edited_at: c.edited_at,
              author_handle: ch?.handle ?? p?.username ?? "user",
              author_name: ch?.name || p?.display_name || p?.username || "Kullanıcı",
              author_avatar_url: cleanStorageUrl(ch?.avatar_url ?? p?.avatar_url ?? null),
              author_verified: Boolean(ch?.verified),
              by_owner: Boolean(c.user_id === c.video_owner_id),
              channel_default: ownerCh?.comments_default ?? "on",
            };
          }),
        );
      }

      case "studio_analytics":
      case "video_analytics": {
        const vids = me ? db.prepare("SELECT * FROM videos WHERE owner_id = ? AND deleted_at IS NULL").all(me.id) : [];
        const totalViews = vids.reduce((s, v) => s + v.views, 0);
        return sendJson(res, 200, {
          totals: { views: totalViews, watch_time_s: totalViews * 40, subscribers: 0, impressions: totalViews * 3 },
          days: [],
          sources: [{ source: "browse", views: totalViews }],
          top_videos: vids.slice(0, 10).map((v) => ({
            id: v.id,
            title: v.title,
            views: v.views,
            watch_time_s: v.views * 40,
            is_short: Boolean(v.is_short),
          })),
          retention: [],
        });
      }

      case "realtime_views":
        return sendJson(res, 200, { total: 0, buckets: [] });

      case "toggle_community_like": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const pid = args.p_post_id;
        const has = db.prepare("SELECT 1 FROM community_post_likes WHERE post_id = ? AND user_id = ?").get(pid, me.id);
        if (has) {
          db.prepare("DELETE FROM community_post_likes WHERE post_id = ? AND user_id = ?").run(pid, me.id);
        } else {
          db.prepare("INSERT INTO community_post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)").run(pid, me.id, nowIso());
        }
        const cnt = db.prepare("SELECT COUNT(*) AS c FROM community_post_likes WHERE post_id = ?").get(pid).c;
        db.prepare("UPDATE community_posts SET like_count = ? WHERE id = ?").run(cnt, pid);
        return sendJson(res, 200, [{ liked: !has, like_count: cnt }]);
      }

      case "start_live_stream": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const ch = ensureUserChannel(me.id, meProfile?.username, meProfile?.display_name);
        const newId = randomUUID();
        const mode = args.p_mode === "hls" ? "hls" : "webrtc";
        const streamKey = mode === "hls" ? String(args.p_hls_url) : `webrtc://${newId}`;
        const ts = nowIso();
        db.prepare(
          `INSERT INTO videos (id, channel_id, owner_id, title, description, visibility, status, hls_key, thumbnail_url, renditions, created_at, published_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'ready', ?, ?, '[]', ?, ?, ?)`,
        ).run(
          newId,
          ch.id,
          me.id,
          String(args.p_title ?? "Live Stream").slice(0, 100),
          String(args.p_description ?? ""),
          args.p_visibility ?? "public",
          streamKey,
          args.p_thumbnail_url ?? null,
          ts,
          ts,
          ts,
        );
        db.prepare(
          "INSERT INTO live_streams (video_id, channel_id, owner_id, status, stream_mode, started_at) VALUES (?, ?, ?, 'live', ?, ?)",
        ).run(newId, ch.id, me.id, mode, ts);
        recalcChannelVideoCount(ch.id);
        return sendJson(res, 200, newId);
      }

      case "end_live_stream": {
        if (!me) return sendRpcError(res, "not_signed_in", 401);
        const s = db.prepare("SELECT * FROM live_streams WHERE video_id = ? AND owner_id = ?").get(args.p_video_id, me.id);
        if (!s) return sendRpcError(res, "not_found", 404);
        db.prepare("UPDATE live_streams SET status = 'ended', ended_at = ? WHERE video_id = ?").run(nowIso(), s.video_id);
        if (args.p_replay_path) {
          db.prepare("UPDATE videos SET hls_key = ?, duration_s = COALESCE(?, duration_s), thumbnail_url = COALESCE(?, thumbnail_url) WHERE id = ?").run(
            args.p_replay_path,
            args.p_duration_s ?? null,
            args.p_thumbnail_url ?? null,
            s.video_id,
          );
        } else if (s.stream_mode === "webrtc") {
          db.prepare("UPDATE videos SET visibility = 'private' WHERE id = ?").run(s.video_id);
          recalcChannelVideoCount(s.channel_id);
        }
        return sendJson(res, 200, "ended");
      }

      case "contact_send": {
        const id = randomUUID();
        db.prepare(
          "INSERT INTO contact_messages (id, name, email, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        ).run(id, String(args.name ?? ""), String(args.email ?? ""), String(args.subject ?? ""), String(args.body ?? ""), nowIso());
        return sendJson(res, 200, id);
      }

      case "admin_contact_messages":
        return sendJson(res, 200, db.prepare("SELECT * FROM contact_messages ORDER BY created_at DESC").all());

      case "admin_contact_mark":
        db.prepare("UPDATE contact_messages SET handled_at = ? WHERE id = ?").run(args.handled ? nowIso() : null, args.id);
        return sendJson(res, 200, null);

      case "sitemap_counts":
        return sendJson(res, 200, [
          {
            videos: db.prepare("SELECT COUNT(*) AS c FROM videos WHERE visibility = 'public' AND status = 'ready'").get().c,
            channels: db.prepare("SELECT COUNT(*) AS c FROM channels").get().c,
          },
        ]);

      case "sitemap_videos":
        return sendJson(
          res,
          200,
          db
            .prepare(
              "SELECT v.id, v.title, v.description, v.thumbnail_url, v.hls_key, v.duration_s, v.published_at, v.updated_at, v.is_short, c.handle AS channel_handle FROM videos v JOIN channels c ON c.id = v.channel_id WHERE v.visibility = 'public' AND v.status = 'ready' AND v.deleted_at IS NULL",
            )
            .all()
            .map((r) => ({ ...r, is_short: Boolean(r.is_short) })),
        );

      case "sitemap_channels":
        return sendJson(res, 200, db.prepare("SELECT handle, name, created_at FROM channels").all());

      default:
        return sendJson(res, 200, []);
    }
  }

  // PostgREST Table Queries (/rest/v1/<table>)
  if (url.pathname.startsWith("/rest/v1/")) {
    const table = url.pathname.slice("/rest/v1/".length);
    const me = currentUserFromReq(req);
    const single = String(req.headers.accept ?? "").includes("vnd.pgrst.object");
    const eq = (col) => {
      const v = url.searchParams.get(col);
      return v?.startsWith("eq.") ? v.slice(3) : null;
    };
    const inList = (col) => {
      const v = url.searchParams.get(col);
      if (!v?.startsWith("in.(") || !v.endsWith(")")) return null;
      return v
        .slice(4, -1)
        .split(",")
        .map((s) => s.replace(/^"|"$/g, ""))
        .filter(Boolean);
    };
    const answerRows = (rows) => {
      if (single) {
        return rows[0] ? sendJson(res, 200, rows[0]) : sendJson(res, 406, { code: "PGRST116", message: "No rows" });
      }
      return sendJson(res, 200, rows);
    };

    if (table === "feature_flags") {
      let rows = db.prepare("SELECT * FROM feature_flags ORDER BY key ASC").all().map((r) => ({
        ...r,
        users: parseJsonCol(r.users, []),
      }));
      const k = eq("key");
      if (k) rows = rows.filter((r) => r.key === k);
      return answerRows(rows);
    }

    if (table === "profiles") {
      if (req.method === "PATCH" || req.method === "POST") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const body = await readJsonBody(req);
        if ("username" in body && typeof body.username === "string") {
          const uname = body.username.trim().toLowerCase();
          if (isGekdake(uname) && !isOwnerUserId(me.id)) {
            return sendJson(res, 400, { code: "23505", message: "username_taken" });
          }
          const conflict = db.prepare("SELECT id FROM profiles WHERE username = ? AND id <> ?").get(uname, me.id);
          if (conflict) return sendJson(res, 400, { code: "23505", message: "username_taken" });
          db.prepare("UPDATE profiles SET username = ? WHERE id = ?").run(uname, me.id);
        }
        if ("display_name" in body) {
          const dname = String(body.display_name ?? "").trim();
          if (isGekdake(dname) && !isOwnerUserId(me.id)) {
            return sendJson(res, 400, { code: "23505", message: "username_taken" });
          }
          db.prepare("UPDATE profiles SET display_name = ? WHERE id = ?").run(dname, me.id);
        }
        if ("bio" in body) db.prepare("UPDATE profiles SET bio = ? WHERE id = ?").run(body.bio, me.id);
        if ("avatar_url" in body) {
          const cleanAv = cleanStorageUrl(body.avatar_url);
          db.prepare("UPDATE profiles SET avatar_url = ? WHERE id = ?").run(cleanAv, me.id);
          db.prepare("UPDATE channels SET avatar_url = ? WHERE owner_id = ?").run(cleanAv, me.id);
        }
        const updated = db.prepare("SELECT * FROM profiles WHERE id = ?").get(me.id);
        return answerRows(
          updated ? [{ ...updated, avatar_url: cleanStorageUrl(updated.avatar_url), onboarded: Boolean(updated.onboarded) }] : [],
        );
      }
      const id = eq("id");
      const r = id ? db.prepare("SELECT * FROM profiles WHERE id = ?").get(id) : null;
      return answerRows(
        r
          ? [
              {
                ...r,
                avatar_url: cleanStorageUrl(r.avatar_url),
                onboarded: Boolean(r.onboarded),
                email_placeholder: Boolean(r.email_placeholder),
              },
            ]
          : [],
      );
    }

    if (table === "channels") {
      if (req.method === "PATCH") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const body = await readJsonBody(req);
        if ("name" in body) {
          const nextName = String(body.name ?? "").trim();
          if (isGekdake(nextName) && !isOwnerUserId(me.id)) {
            return sendJson(res, 400, { code: "P0001", message: "handle_taken" });
          }
          db.prepare("UPDATE channels SET name = ? WHERE owner_id = ?").run(nextName, me.id);
        }
        if ("description" in body) db.prepare("UPDATE channels SET description = ? WHERE owner_id = ?").run(body.description, me.id);
        if ("links" in body) db.prepare("UPDATE channels SET links = ? WHERE owner_id = ?").run(JSON.stringify(body.links ?? []), me.id);
        if ("banner_url" in body) db.prepare("UPDATE channels SET banner_url = ? WHERE owner_id = ?",).run(cleanStorageUrl(body.banner_url), me.id);
        if ("avatar_url" in body) db.prepare("UPDATE channels SET avatar_url = ? WHERE owner_id = ?",).run(cleanStorageUrl(body.avatar_url), me.id);
        const c = db.prepare("SELECT * FROM channels WHERE owner_id = ?").get(me.id);
        return answerRows(c ? [hydrateChannel(c)] : []);
      }
      let rows = db.prepare("SELECT * FROM channels").all();
      if (eq("id")) rows = rows.filter((r) => r.id === eq("id"));
      if (eq("handle")) rows = rows.filter((r) => r.handle === eq("handle"));
      if (eq("owner_id")) rows = rows.filter((r) => r.owner_id === eq("owner_id"));
      return answerRows(rows.map(hydrateChannel));
    }

    if (table === "videos") {
      let rows = db.prepare("SELECT * FROM videos WHERE deleted_at IS NULL ORDER BY created_at DESC").all();
      if (eq("id")) rows = rows.filter((r) => r.id === eq("id"));
      if (eq("owner_id")) rows = rows.filter((r) => r.owner_id === eq("owner_id"));
      if (eq("channel_id")) rows = rows.filter((r) => r.channel_id === eq("channel_id"));
      if (eq("visibility")) rows = rows.filter((r) => r.visibility === eq("visibility"));
      if (eq("status")) rows = rows.filter((r) => r.status === eq("status"));
      return answerRows(
        rows.map((v) => ({
          ...v,
          renditions: parseJsonCol(v.renditions, []),
          tags: parseJsonCol(v.tags, []),
          is_short: Boolean(v.is_short),
        })),
      );
    }

    if (table === "community_posts") {
      if (req.method === "POST") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const body = await readJsonBody(req);
        const id = randomUUID();
        const ts = nowIso();
        db.prepare(
          "INSERT INTO community_posts (id, channel_id, owner_id, body, image_url, poll_options, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(id, body.channel_id, me.id, String(body.body ?? ""), body.image_url ?? null, JSON.stringify(body.poll_options ?? []), ts);
        const row = { id, created_at: ts };
        return answerRows([row]);
      }
      if (req.method === "DELETE") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const id = eq("id");
        if (id) db.prepare("DELETE FROM community_posts WHERE id = ? AND owner_id = ?").run(id, me.id);
        return sendJson(res, 200, []);
      }
      let rows = db.prepare("SELECT * FROM community_posts ORDER BY created_at DESC").all();
      if (eq("channel_id")) rows = rows.filter((r) => r.channel_id === eq("channel_id"));
      return answerRows(rows.map((r) => ({ ...r, poll_options: parseJsonCol(r.poll_options, []) })));
    }

    if (table === "community_post_likes") {
      let rows = db.prepare("SELECT * FROM community_post_likes").all();
      if (eq("user_id")) rows = rows.filter((r) => r.user_id === eq("user_id"));
      const ids = inList("post_id");
      if (ids) rows = rows.filter((r) => ids.includes(r.post_id));
      return answerRows(rows);
    }

    if (table === "community_poll_votes") {
      if (req.method === "POST") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const body = await readJsonBody(req);
        db.prepare(
          "INSERT INTO community_poll_votes (post_id, user_id, option_index, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(post_id, user_id) DO UPDATE SET option_index = excluded.option_index",
        ).run(body.post_id, me.id, Number(body.option_index), nowIso());
        return sendJson(res, 200, []);
      }
      let rows = db.prepare("SELECT * FROM community_poll_votes").all();
      if (eq("post_id")) rows = rows.filter((r) => r.post_id === eq("post_id"));
      const ids = inList("post_id");
      if (ids) rows = rows.filter((r) => ids.includes(r.post_id));
      return answerRows(rows);
    }

    if (table === "live_streams") {
      let rows = db.prepare("SELECT * FROM live_streams ORDER BY started_at DESC").all();
      if (eq("video_id")) rows = rows.filter((r) => r.video_id === eq("video_id"));
      if (eq("channel_id")) rows = rows.filter((r) => r.channel_id === eq("channel_id"));
      const select = url.searchParams.get("select") ?? "";
      if (select.includes("videos")) {
        rows = rows
          .map((s) => {
            const v = db.prepare("SELECT * FROM videos WHERE id = ? AND deleted_at IS NULL").get(s.video_id);
            if (!v) return null;
            const ch = db.prepare("SELECT * FROM channels WHERE id = ?").get(v.channel_id);
            return {
              ...s,
              videos: {
                id: v.id,
                title: v.title,
                visibility: v.visibility,
                thumbnail_url: v.thumbnail_url,
                views: v.views,
                channels: ch
                  ? { id: ch.id, handle: ch.handle, name: ch.name, avatar_url: ch.avatar_url, verified: Boolean(ch.verified) }
                  : null,
              },
            };
          })
          .filter(Boolean);
      }
      return answerRows(rows);
    }

    if (table === "live_chat_messages") {
      if (req.method === "POST") {
        if (!me) return sendJson(res, 401, { message: "Unauthorized" });
        const body = await readJsonBody(req);
        const id = randomUUID();
        const ts = nowIso();
        db.prepare(
          "INSERT INTO live_chat_messages (id, video_id, user_id, author_name, author_avatar_url, author_handle, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(id, body.video_id, me.id, body.author_name, body.author_avatar_url ?? null, body.author_handle ?? null, body.body, ts);
        const row = db.prepare("SELECT * FROM live_chat_messages WHERE id = ?").get(id);
        return answerRows([row]);
      }
      let rows = db.prepare("SELECT * FROM live_chat_messages ORDER BY created_at ASC").all();
      if (eq("video_id")) rows = rows.filter((r) => r.video_id === eq("video_id"));
      return answerRows(rows.slice(-100));
    }

    return answerRows([]);
  }

  return false;
}

// 7. Start Gateway + Cloudflare HTTPS Tunnel + Next.js Production Server --------------

let publicUrl = process.env.PUBLIC_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || `http://localhost:${GATEWAY_PORT}`;

const proxyAgent = new HttpAgent({ keepAlive: true, keepAliveMsecs: 30_000, maxSockets: 128 });
const nextStaticDir = join(root, ".next", "static");
const publicStaticDir = join(root, "public");

async function handleGatewayRequest(req, res) {
  try {
    const rawPath = (req.url ?? "/").split("?")[0];

    // Ultra-fast direct static serving for immutable Next.js bundles & brand images (zero proxy CPU overhead)
    if ((req.method === "GET" || req.method === "HEAD") && rawPath.startsWith("/_next/static/")) {
      const rel = normalize(decodeURIComponent(rawPath.slice("/_next/static/".length))).replace(/^([/\\])+/, "");
      const target = join(nextStaticDir, rel);
      if (target.startsWith(nextStaticDir) && existsSync(target)) {
        serveFileWithRange(req, res, target, "public, max-age=31536000, immutable");
        return;
      }
    }
    if (
      (req.method === "GET" || req.method === "HEAD") &&
      (rawPath === "/lahmacun.png" || rawPath === "/astronaut-empty.png" || rawPath === "/favicon.ico")
    ) {
      const target = join(publicStaticDir, rawPath.slice(1));
      if (existsSync(target)) {
        serveFileWithRange(req, res, target, "public, max-age=86400");
        return;
      }
    }
    if ((req.method === "GET" || req.method === "HEAD") && rawPath === "/api/health") {
      sendJson(res, 200, { ok: true });
      return;
    }

    const url = new URL(req.url ?? "/", publicUrl);
    res._pgrstSingle =
      url.pathname.startsWith("/rest/v1/rpc/") && String(req.headers.accept ?? "").includes("vnd.pgrst.object");
    const handled = await handleSupabaseApi(req, res, url);
    if (handled || res.headersSent || res.writableEnded) return;

    // Reverse proxy everything else to Next.js production server over pooled keep-alive sockets
    const proxyReq = httpRequest(
      {
        hostname: "127.0.0.1",
        port: NEXT_PORT,
        path: req.url,
        method: req.method,
        agent: proxyAgent,
        headers: {
          ...req.headers,
          host: req.headers.host || `localhost:${GATEWAY_PORT}`,
        },
      },
      (proxyRes) => {
        if (!res.headersSent && !res.writableEnded) {
          res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
          proxyRes.pipe(res);
        } else {
          proxyRes.resume();
        }
      },
    );
    proxyReq.on("error", () => {
      if (!res.headersSent && !res.writableEnded) {
        res.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
        res.end("LahmacunTube sunucusu hazırlanıyor, 1 saniye sonra yenileyin...");
      }
    });
    req.pipe(proxyReq);
  } catch (err) {
    if (!res.headersSent && !res.writableEnded) {
      sendJson(res, 500, { error: "internal_error", message: String(err?.message ?? err) });
    }
  }
}

const gateway = createServer(handleGatewayRequest);

gateway.on("upgrade", (req, socket) => {
  if ((req.url ?? "").startsWith("/realtime/v1/websocket")) {
    upgradeRealtimeWebSocket(req, socket);
  } else {
    socket.destroy();
  }
});

const LISTEN_HOST = process.env.LISTEN_HOST || "0.0.0.0";
await new Promise((r) => gateway.listen(GATEWAY_PORT, LISTEN_HOST, r));
console.log(`Gateway & SQLite Backend listening on http://${LISTEN_HOST}:${GATEWAY_PORT}`);

// Also bind loopback 127.0.0.1:3400 whenever cloud host assigns a dynamic PORT (e.g. Render PORT=10000)
let loopback3400 = null;
if (GATEWAY_PORT !== 3400) {
  loopback3400 = createServer(handleGatewayRequest);
  loopback3400.on("upgrade", (req, socket) => {
    if ((req.url ?? "").startsWith("/realtime/v1/websocket")) upgradeRealtimeWebSocket(req, socket);
    else socket.destroy();
  });
  loopback3400.on("error", () => {});
  await new Promise((r) => loopback3400.listen(3400, "127.0.0.1", r));
}

let tunnelProc = null;
if (USE_TUNNEL) {
  const cfBin = findExecutable("cloudflared", [
    "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe",
    "C:\\Program Files\\cloudflared\\cloudflared.exe",
    join(
      process.env.LOCALAPPDATA ?? "",
      "Microsoft\\WinGet\\Packages\\Cloudflare.cloudflared_Microsoft.Winget.Source_8wekyb3d8bbwe\\cloudflared.exe",
    ),
  ]);
  if (cfBin) {
    console.log("Starting Cloudflare HTTPS Quick Tunnel...");
    tunnelProc = spawn(cfBin, ["tunnel", "--url", `http://127.0.0.1:${GATEWAY_PORT}`, "--no-autoupdate"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const foundUrl = await new Promise((resolveUrl) => {
      const timeout = setTimeout(() => resolveUrl(null), 20_000);
      const onChunk = (buf) => {
        const text = buf.toString("utf8");
        const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (m) {
          clearTimeout(timeout);
          resolveUrl(m[0]);
        }
      };
      tunnelProc.stdout.on("data", onChunk);
      tunnelProc.stderr.on("data", onChunk);
      tunnelProc.on("exit", () => {
        clearTimeout(timeout);
        resolveUrl(null);
      });
    });
    if (foundUrl) {
      publicUrl = foundUrl;
      writeFileSync(join(root, "online-url.txt"), publicUrl + "\n");
      console.log(`\n========================================================`);
      console.log(`PUBLIC ONLINE URL: ${publicUrl}`);
      console.log(`========================================================\n`);
    }
  }
}

const standaloneDir = join(root, ".next", "standalone");
const standaloneServer = join(standaloneDir, "server.js");
if (existsSync(standaloneServer)) {
  cpSync(join(root, "public"), join(standaloneDir, "public"), { recursive: true, force: true });
  cpSync(join(root, ".next", "static"), join(standaloneDir, ".next", "static"), { recursive: true, force: true });
}

const nextCli = join(root, "node_modules", "next", "dist", "bin", "next");
const localGatewayUrl = `http://127.0.0.1:${GATEWAY_PORT}`;
const nextEnv = {
  ...process.env,
  NODE_ENV: "production",
  HOSTNAME: "127.0.0.1",
  PORT: String(NEXT_PORT),
  INTERNAL_SUPABASE_URL: localGatewayUrl,
  INTERNAL_SUPABASE_KEY: "sb_publishable_youtube_online_builtin",
  NEXT_PUBLIC_SUPABASE_URL: localGatewayUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_youtube_online_builtin",
  MEDIA_PUBLIC_URL: "",
  SITE_URL: publicUrl,
  NO_PROXY: "127.0.0.1,localhost",
  no_proxy: "127.0.0.1,localhost",
};

console.log(`Starting Next.js production server on port ${NEXT_PORT}...`);
const nextProc = existsSync(standaloneServer)
  ? spawn(process.execPath, [standaloneServer], {
      cwd: standaloneDir,
      env: nextEnv,
      stdio: "inherit",
    })
  : spawn(process.execPath, [nextCli, "start", "-H", "127.0.0.1", "-p", String(NEXT_PORT)], {
      cwd: root,
      env: nextEnv,
      stdio: "inherit",
    });

const shutdown = () => {
  try {
    nextProc.kill();
  } catch {}
  try {
    tunnelProc?.kill();
  } catch {}
  gateway.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
