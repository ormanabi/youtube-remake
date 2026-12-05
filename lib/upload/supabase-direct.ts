"use client";

import { useSession } from "@/lib/store/session";
import { createClient } from "@/lib/supabase/client";
import { UploadCancelled } from "./parts";

export const VIDEOS_BUCKET = "videos";
export const THUMBNAILS_BUCKET = "thumbnails";
const CHUNK_BYTES = 20 * 1024 * 1024; // 20 MB chunks keep every request well below Cloudflare's 100 MB limit.

function sendChunkXhr(opts: {
  endpoint: string;
  token: string;
  apiKey: string;
  mime: string;
  chunk: Blob;
  append: boolean;
  signal: AbortSignal;
  onChunkProgress: (loaded: number) => void;
}): Promise<void> {
  const { endpoint, token, apiKey, mime, chunk, append, signal, onChunkProgress } = opts;
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const onAbort = () => {
      xhr.abort();
      reject(new UploadCancelled());
    };
    if (signal.aborted) {
      reject(new UploadCancelled());
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });

    xhr.open("POST", endpoint);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", apiKey);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.setRequestHeader("x-upsert", "true");
    if (append) xhr.setRequestHeader("x-append", "true");
    xhr.setRequestHeader("cache-control", "3600");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onChunkProgress(e.loaded);
    };
    xhr.onload = () => {
      signal.removeEventListener("abort", onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        onChunkProgress(chunk.size);
        resolve();
      } else {
        let msg = `Video yüklenemedi (${xhr.status}).`;
        try {
          const parsed = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          if (parsed.message) msg = parsed.message;
          else if (parsed.error) msg = parsed.error;
        } catch {
          // Plain response body.
        }
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new Error("Video yüklenirken ağ hatası oluştu."));
    };
    xhr.onabort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new UploadCancelled());
    };
    xhr.send(chunk);
  });
}

/**
 * Uploads a video file straight from the browser to Storage (`videos` bucket)
 * with XMLHttpRequest (chunked in 20 MB slices when using the built-in gateway)
 * so the upload progress bar updates smoothly and large files pass cleanly
 * through Cloudflare HTTPS tunnels.
 */
export async function uploadVideoDirect(opts: {
  file: File;
  mime: string;
  storagePath: string;
  signal: AbortSignal;
  onProgress: (sent: number) => void;
}): Promise<void> {
  const { file, mime, storagePath, signal, onProgress } = opts;
  if (signal.aborted) throw new UploadCancelled();

  const config = useSession.getState().config;
  const supabase = createClient();
  if (!config || !supabase) throw new Error("Sunucu bağlantısı kurulamadı. Sayfayı yenileyip tekrar deneyin.");

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Video yüklemek için önce giriş yapın.");

  const encodedPath = storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const isLocalGateway = /^http:\/\/127\.0\.0\.1:\d+$/i.test(config.url);
  const baseUrl =
    typeof window !== "undefined" && isLocalGateway
      ? window.location.origin
      : config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/storage/v1/object/${VIDEOS_BUCKET}/${encodedPath}`;

  if (!isLocalGateway || file.size <= CHUNK_BYTES) {
    await sendChunkXhr({
      endpoint,
      token,
      apiKey: config.key,
      mime,
      chunk: file,
      append: false,
      signal,
      onChunkProgress: onProgress,
    });
    return;
  }

  let offset = 0;
  let chunkIndex = 0;
  while (offset < file.size) {
    const end = Math.min(offset + CHUNK_BYTES, file.size);
    const slice = file.slice(offset, end, mime);
    const baseOffset = offset;
    await sendChunkXhr({
      endpoint,
      token,
      apiKey: config.key,
      mime,
      chunk: slice,
      append: chunkIndex > 0,
      signal,
      onChunkProgress: (loaded) => onProgress(Math.min(file.size, baseOffset + loaded)),
    });
    offset = end;
    chunkIndex++;
  }
}

export type CapturedVideoMeta = {
  width: number | null;
  height: number | null;
  durationS: number | null;
  thumbnailUrl: string | null;
};

/**
 * Captures up to three WebP stills (25%, 50%, 75%) from the picked video in the
 * browser and uploads them to `thumbnails/<ownerId>/<videoId>/thumb-<n>.webp`.
 * Never fails the video upload if a browser cannot decode the container.
 */
export async function captureAndUploadStills(
  file: File,
  ownerId: string,
  videoId: string,
): Promise<CapturedVideoMeta> {
  if (typeof document === "undefined") {
    return { width: null, height: null, durationS: null, thumbnailUrl: null };
  }
  const supabase = createClient();
  const video = document.createElement("video");
  const objectUrl = URL.createObjectURL(file);
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;

  const cleanup = () => {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  };

  try {
    const meta = await new Promise<{ width: number; height: number; durationS: number } | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 10_000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        if (video.videoWidth > 0 && video.videoHeight > 0 && Number.isFinite(video.duration) && video.duration > 0) {
          resolve({ width: video.videoWidth, height: video.videoHeight, durationS: video.duration });
        } else {
          resolve(null);
        }
      };
      video.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      video.src = objectUrl;
    });

    if (!meta || !supabase) {
      cleanup();
      return { width: meta?.width ?? null, height: meta?.height ?? null, durationS: meta?.durationS ?? null, thumbnailUrl: null };
    }

    const scale = Math.min(1, 1280 / Math.max(meta.width, 1));
    const cw = Math.max(2, Math.round(meta.width * scale));
    const ch = Math.max(2, Math.round(meta.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      cleanup();
      return { ...meta, thumbnailUrl: null };
    }

    const fractions = [0.25, 0.5, 0.75];
    const bucket = supabase.storage.from(THUMBNAILS_BUCKET);
    let primaryUrl: string | null = null;

    for (let i = 0; i < fractions.length; i++) {
      const targetTime = Math.min(Math.max(0.05, meta.durationS * fractions[i]), Math.max(0.05, meta.durationS - 0.05));
      const seekOk = await new Promise<boolean>((resolve) => {
        const t = setTimeout(() => resolve(false), 4000);
        video.onseeked = () => {
          clearTimeout(t);
          resolve(true);
        };
        video.onerror = () => {
          clearTimeout(t);
          resolve(false);
        };
        try {
          video.currentTime = targetTime;
        } catch {
          clearTimeout(t);
          resolve(false);
        }
      });
      if (!seekOk) continue;

      ctx.drawImage(video, 0, 0, cw, ch);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
      if (!blob) continue;

      const path = `${ownerId}/${videoId}/thumb-${i + 1}.webp`;
      const { error } = await bucket.upload(path, blob, {
        contentType: "image/webp",
        upsert: true,
        cacheControl: "31536000",
      });
      if (!error && i === 0) {
        const pub = bucket.getPublicUrl(path).data.publicUrl;
        const relIdx = pub.indexOf("/storage/v1/object/public/");
        primaryUrl = relIdx >= 0 ? pub.slice(relIdx) : pub;
      }
    }

    cleanup();
    return { ...meta, thumbnailUrl: primaryUrl };
  } catch {
    cleanup();
    return { width: null, height: null, durationS: null, thumbnailUrl: null };
  }
}
