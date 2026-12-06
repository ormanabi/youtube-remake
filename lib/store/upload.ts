"use client";

import { create } from "zustand";
import { probeVideoFile } from "@/lib/shorts/probe";
import { shortProblem } from "@/lib/shorts/rules";
import { useSession } from "@/lib/store/session";
import { SpeedMeter, UploadCancelled, uploadParts, xhrPutPart, type SignedPart } from "@/lib/upload/parts";
import {
  detailsProblem,
  fileProblem,
  titleFromFileName,
  uploadErrorText,
  videoTypeFor,
  type Details,
} from "@/lib/upload/rules";
import { captureAndUploadStills, uploadVideoDirect } from "@/lib/upload/supabase-direct";

export type UploadPhase = "idle" | "signing" | "uploading" | "finishing" | "done" | "failed";

/**
 * The "Upload as a Short" box (feature 11). The file's shape is read in the
 * browser when it is picked; the box can only be ticked when the file is
 * vertical and 60 seconds or less, else `problem` says why. Ticked by itself
 * when the file qualifies. Saved after the upload, with the shorts flag on.
 */
export type ShortBox = { state: "checking" | "ready"; problem: string | null; on: boolean };

type SignResponse = { videoId: string; uploadId: string; parts: SignedPart[] };
type DirectStartResponse = { videoId: string; ownerId: string; storagePath: string };

type UploadState = {
  phase: UploadPhase;
  fileName: string;
  total: number;
  sent: number;
  speed: number;
  details: Details;
  videoId: string | null;
  watchUrl: string | null;
  readyImmediately: boolean;
  error: string | null;
  /** A short line under the drop zone, like "Upload cancelled". */
  notice: string | null;
  short: ShortBox;
  pick: (file: File) => void;
  setDetails: (patch: Partial<Details>) => void;
  setShortOn: (on: boolean) => void;
  cancel: () => Promise<void>;
  reset: () => void;
};

const emptyDetails: Details = { title: "", description: "", visibility: "public" };
const checkingShort: ShortBox = { state: "checking", problem: null, on: false };

// The running upload lives outside the store: it is not something to render.
let running: {
  controller: AbortController;
  videoId: string | null;
  uploadId: string | null;
  direct: boolean;
} | null = null;
// Counts picks, so a slow file probe never lands on the next file's box.
let picks = 0;

class HttpStatusError extends Error {
  status: number;
  code: string | undefined;
  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
  if (!res.ok) throw new HttpStatusError(res.status, json.error, json.message || uploadErrorText(json.error));
  return json;
}

export const useUpload = create<UploadState>((set, get) => ({
  phase: "idle",
  fileName: "",
  total: 0,
  sent: 0,
  speed: 0,
  details: emptyDetails,
  videoId: null,
  watchUrl: null,
  readyImmediately: false,
  error: null,
  notice: null,
  short: checkingShort,

  pick(file) {
    if (running) return;
    const problem = fileProblem(file);
    if (problem) {
      set({ notice: problem });
      return;
    }
    const mime = videoTypeFor(file)!;
    const controller = new AbortController();
    running = { controller, videoId: null, uploadId: null, direct: false };
    const details = { ...emptyDetails, title: titleFromFileName(file.name) };
    set({
      phase: "signing",
      fileName: file.name,
      total: file.size,
      sent: 0,
      speed: 0,
      details,
      videoId: null,
      watchUrl: null,
      readyImmediately: false,
      error: null,
      notice: null,
      short: checkingShort,
    });

    const seq = ++picks;
    const forceShort = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("short") === "1";
    void probeVideoFile(file).then((shape) => {
      if (seq !== picks) return;
      const problem = shortProblem(shape);
      set({ short: { state: "ready", problem: null, on: forceShort || problem === null } });
    });

    void (async () => {
      const job = running!;
      try {
        let signed: SignResponse | null = null;
        try {
          signed = await postJson<SignResponse>(
            "/api/upload/sign",
            { title: details.title, bytes: file.size, mime },
            controller.signal,
          );
        } catch (err) {
          if (err instanceof HttpStatusError && (err.status === 501 || err.code === "not_configured")) {
            signed = null;
          } else {
            throw err;
          }
        }

        if (signed) {
          job.videoId = signed.videoId;
          job.uploadId = signed.uploadId;
          set({ phase: "uploading", videoId: signed.videoId });

          const meter = new SpeedMeter();
          let lastPaint = 0;
          const parts = await uploadParts({
            file,
            parts: signed.parts,
            putPart: xhrPutPart,
            signal: controller.signal,
            onProgress: (sent) => {
              const speed = meter.add(sent);
              const now = Date.now();
              if (now - lastPaint > 200 || sent === file.size) {
                lastPaint = now;
                set({ sent, speed });
              }
            },
          });

          set({ phase: "finishing", sent: file.size });
          const d = get().details;
          const finalDetails = detailsProblem(d) ? { ...d, title: d.title.trim() || details.title } : d;
          const done = await postJson<{ watchUrl: string }>(
            "/api/upload/complete",
            { videoId: signed.videoId, uploadId: signed.uploadId, parts, ...finalDetails },
            controller.signal,
          );
          running = null;
          set({ phase: "done", watchUrl: done.watchUrl, readyImmediately: false, details: finalDetails });
          const box = get().short;
          if (useSession.getState().flags.shorts && box.state === "ready" && box.problem === null) {
            void postJson("/api/shorts/choice", { videoId: signed.videoId, on: box.on }).catch(() => undefined);
          }
          return;
        }

        // Serverless Supabase Storage mode (no Cloudflare R2 / encoder box required).
        job.direct = true;
        const started = await postJson<DirectStartResponse>(
          "/api/upload/direct",
          { action: "start", title: details.title, bytes: file.size, mime },
          controller.signal,
        );
        job.videoId = started.videoId;
        set({ phase: "uploading", videoId: started.videoId });

        const meter = new SpeedMeter();
        let lastPaint = 0;
        const stillsPromise = captureAndUploadStills(file, started.ownerId, started.videoId);

        await uploadVideoDirect({
          file,
          mime,
          storagePath: started.storagePath,
          signal: controller.signal,
          onProgress: (sent) => {
            const speed = meter.add(sent);
            const now = Date.now();
            if (now - lastPaint > 200 || sent === file.size) {
              lastPaint = now;
              set({ sent, speed });
            }
          },
        });

        set({ phase: "finishing", sent: file.size });
        const meta = await stillsPromise;
        const d = get().details;
        const finalDetails = detailsProblem(d) ? { ...d, title: d.title.trim() || details.title } : d;
        const done = await postJson<{ watchUrl: string; readyImmediately?: boolean }>(
          "/api/upload/direct",
          {
            action: "complete",
            videoId: started.videoId,
            ...finalDetails,
            durationS: meta.durationS,
            width: meta.width,
            height: meta.height,
            thumbnailUrl: meta.thumbnailUrl,
          },
          controller.signal,
        );
        const box = get().short;
        if (useSession.getState().flags.shorts && box.state === "ready") {
          await postJson("/api/shorts/choice", { videoId: started.videoId, on: box.on }).catch(() => undefined);
        }
        running = null;
        set({
          phase: "done",
          watchUrl: box.on ? `/shorts/${started.videoId}` : done.watchUrl,
          readyImmediately: true,
          details: finalDetails,
        });
      } catch (err) {
        if (err instanceof UploadCancelled || controller.signal.aborted) return;
        running = null;
        if (job.videoId) {
          if (job.direct) {
            void postJson("/api/upload/direct", { action: "abort", videoId: job.videoId }).catch(() => undefined);
          } else if (job.uploadId) {
            void postJson("/api/upload/abort", { videoId: job.videoId, uploadId: job.uploadId }).catch(() => undefined);
          }
        }
        set({ phase: "failed", error: (err as Error).message || uploadErrorText(null) });
      }
    })();
  },

  setDetails(patch) {
    set({ details: { ...get().details, ...patch } });
  },

  setShortOn(on) {
    const { short: box, phase, videoId } = get();
    set({ short: { ...box, state: "ready", problem: null, on } });
    if (phase === "done" && videoId && useSession.getState().flags.shorts) {
      void postJson("/api/shorts/choice", { videoId, on }).catch(() => undefined);
    }
  },

  async cancel() {
    const job = running;
    running = null;
    if (!job) return;
    job.controller.abort();
    set({ ...initialView(), notice: "Upload cancelled." });
    if (job.videoId) {
      if (job.direct) {
        await postJson("/api/upload/direct", { action: "abort", videoId: job.videoId }).catch(() => undefined);
      } else if (job.uploadId) {
        await postJson("/api/upload/abort", { videoId: job.videoId, uploadId: job.uploadId }).catch(() => undefined);
      }
    }
  },

  reset() {
    if (running) return;
    set(initialView());
  },
}));

function initialView() {
  return {
    phase: "idle" as const,
    fileName: "",
    total: 0,
    sent: 0,
    speed: 0,
    details: emptyDetails,
    videoId: null,
    watchUrl: null,
    readyImmediately: false,
    error: null,
    notice: null,
    short: checkingShort,
  };
}
