"use client";

import { createClient } from "@/lib/supabase/client";
import { readSupabaseConfig } from "@/lib/supabase/env";
import { UploadCancelled } from "./parts";

export const VIDEOS_BUCKET = "videos";
export const THUMBNAILS_BUCKET = "thumbnails";

/**
 * Uploads a video file straight from the browser to Supabase Storage (`videos`
 * bucket) with XMLHttpRequest so the upload progress bar updates smoothly and
 * the Cancel button can abort the transfer at any moment.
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

  const config = readSupabaseConfig();
  const supabase = createClient();
  if (!config || !supabase) throw new Error("Database is not connected.");

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Sign in to upload a video.");

  const encodedPath = storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const baseUrl =
    typeof window !== "undefined" && /^http:\/\/127\.0\.0\.1:\d+$/i.test(config.url)
      ? window.location.origin
      : config.url.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/storage/v1/object/${VIDEOS_BUCKET}/${encodedPath}`;

  await new Promise<void>((resolve, reject) => {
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
    xhr.setRequestHeader("apikey", config.key);
    xhr.setRequestHeader("Content-Type", mime);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("cache-control", "3600");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      signal.removeEventListener("abort", onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(file.size);
        resolve();
      } else {
        let msg = `Storage upload failed (${xhr.status}).`;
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
      reject(new Error("Network error while uploading the video."));
    };
    xhr.onabort = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new UploadCancelled());
    };
    xhr.send(file);
  });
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
        primaryUrl = bucket.getPublicUrl(path).data.publicUrl;
      }
    }

    cleanup();
    return { ...meta, thumbnailUrl: primaryUrl };
  } catch {
    cleanup();
    return { width: null, height: null, durationS: null, thumbnailUrl: null };
  }
}
