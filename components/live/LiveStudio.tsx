"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CameraIcon, LiveIcon } from "@/components/icons";
import { LiveChat } from "@/components/live/LiveChat";
import { createClient } from "@/lib/supabase/client";
import { DESCRIPTION_MAX, TITLE_MAX, type Visibility } from "@/lib/upload/rules";
import { uploadVideoDirect } from "@/lib/upload/supabase-direct";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export function LiveStudio({ preview = false }: { preview?: boolean }) {
  const [mode, setMode] = useState<"webrtc" | "hls">("webrtc");
  const [sourceKind, setSourceKind] = useState<"camera" | "screen">("camera");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [hlsUrl, setHlsUrl] = useState("");
  const [phase, setPhase] = useState<"setup" | "starting" | "live" | "ending" | "ended">("setup");
  const [videoId, setVideoId] = useState<string | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [watchUrl, setWatchUrl] = useState<string | null>(null);
  const [viewerCount, setViewerCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [streamReady, setStreamReady] = useState(false);

  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtMsRef = useRef<number>(0);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const roomRef = useRef<ReturnType<NonNullable<ReturnType<typeof createClient>>["channel"]> | null>(null);
  const thumbUrlRef = useRef<string | null>(null);

  function stopLocalMedia() {
    for (const pc of peersRef.current.values()) pc.close();
    peersRef.current.clear();
    setViewerCount(0);
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) track.stop();
      mediaStreamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setStreamReady(false);
  }

  useEffect(() => {
    return () => {
      stopLocalMedia();
      const supabase = createClient();
      if (supabase && roomRef.current) {
        void supabase.removeChannel(roomRef.current);
      }
    };
  }, []);

  async function enableDevice(kind: "camera" | "screen") {
    setError(null);
    stopLocalMedia();
    setSourceKind(kind);
    try {
      const stream =
        kind === "screen"
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 1280 }, height: { ideal: 720 } },
              audio: true,
            });
      mediaStreamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        await videoPreviewRef.current.play().catch(() => {});
      }
      setStreamReady(true);
    } catch {
      setError(
        kind === "screen"
          ? "Ekran paylaşımı iptal edildi veya tarayıcı tarafından engellendi."
          : "Kamera veya mikrofon izni reddedildi.",
      );
    }
  }

  async function capturePreviewFrame(uid: string): Promise<string | null> {
    const v = videoPreviewRef.current;
    const supabase = createClient();
    if (!v || !supabase || v.videoWidth <= 0 || v.videoHeight <= 0) return null;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(1280, v.videoWidth);
      canvas.height = Math.round((v.videoHeight * canvas.width) / v.videoWidth);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
      if (!blob) return null;
      const path = `${uid}/live-${Date.now()}.webp`;
      const bucket = supabase.storage.from("thumbnails");
      const { error: upErr } = await bucket.upload(path, blob, {
        contentType: "image/webp",
        upsert: true,
        cacheControl: "3600",
      });
      if (upErr) return null;
      return bucket.getPublicUrl(path).data.publicUrl;
    } catch {
      return null;
    }
  }

  async function goLive() {
    if (preview) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Canlı yayınınıza bir başlık verin.");
      return;
    }
    if (mode === "webrtc" && !mediaStreamRef.current) {
      setError("Yayına geçmeden önce kameranızı açın veya ekran paylaşın.");
      return;
    }
    if (mode === "hls" && !/^https:\/\/.+\.m3u8(\?.*)?$/i.test(hlsUrl.trim())) {
      setError("Geçerli bir https://...m3u8 HLS yayın adresi girin.");
      return;
    }

    setPhase("starting");
    setError(null);
    try {
      const supabase = createClient();
      if (!supabase) throw new Error("Sunucu bağlantısı kurulamadı.");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Önce giriş yapmalısınız.");

      const capturedThumb = mode === "webrtc" ? await capturePreviewFrame(auth.user.id) : null;
      thumbUrlRef.current = capturedThumb;

      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "start",
          title: cleanTitle,
          description,
          visibility,
          mode,
          hlsUrl: mode === "hls" ? hlsUrl.trim() : undefined,
          thumbnailUrl: capturedThumb,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        videoId?: string;
        ownerId?: string;
        watchUrl?: string;
        message?: string;
      };
      if (!res.ok || !json.videoId) throw new Error(json.message || "Canlı yayın başlatılamadı.");

      const id = json.videoId;
      setVideoId(id);
      setOwnerId(json.ownerId ?? auth.user.id);
      setWatchUrl(json.watchUrl ?? `/watch?v=${id}`);
      startedAtMsRef.current = Date.now();

      if (mode === "webrtc" && mediaStreamRef.current) {
        const stream = mediaStreamRef.current;

        // Start local recording so ending the stream saves a permanent VOD replay.
        chunksRef.current = [];
        try {
          const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
            ? "video/webm;codecs=vp8,opus"
            : "video/webm";
          const rec = new MediaRecorder(stream, { mimeType });
          rec.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
          };
          rec.start(2000);
          recorderRef.current = rec;
        } catch {
          recorderRef.current = null;
        }

        // Open WebRTC signaling room over Supabase Realtime Broadcast.
        const room = supabase.channel(`live-room:${id}`, {
          config: { broadcast: { self: false } },
        });
        roomRef.current = room;

        room
          .on("broadcast", { event: "viewer-join" }, async ({ payload }) => {
            const viewerId = String((payload as { viewerId?: string })?.viewerId ?? "");
            if (!viewerId || !mediaStreamRef.current) return;
            peersRef.current.get(viewerId)?.close();

            const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
            peersRef.current.set(viewerId, pc);
            setViewerCount(peersRef.current.size);

            for (const track of mediaStreamRef.current.getTracks()) {
              pc.addTrack(track, mediaStreamRef.current);
            }
            pc.onicecandidate = (ev) => {
              if (ev.candidate) {
                void room.send({
                  type: "broadcast",
                  event: "broadcaster-ice",
                  payload: { viewerId, candidate: ev.candidate.toJSON() },
                });
              }
            };
            pc.onconnectionstatechange = () => {
              if (pc.connectionState === "disconnected" || pc.connectionState === "failed" || pc.connectionState === "closed") {
                peersRef.current.delete(viewerId);
                setViewerCount(peersRef.current.size);
              }
            };

            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            void room.send({
              type: "broadcast",
              event: "broadcaster-offer",
              payload: { viewerId, sdp: offer },
            });
          })
          .on("broadcast", { event: "viewer-answer" }, async ({ payload }) => {
            const { viewerId, sdp } = (payload ?? {}) as { viewerId?: string; sdp?: RTCSessionDescriptionInit };
            const pc = viewerId ? peersRef.current.get(viewerId) : null;
            if (pc && sdp && pc.signalingState !== "stable") {
              await pc.setRemoteDescription(new RTCSessionDescription(sdp)).catch(() => {});
            }
          })
          .on("broadcast", { event: "viewer-ice" }, async ({ payload }) => {
            const { viewerId, candidate } = (payload ?? {}) as { viewerId?: string; candidate?: RTCIceCandidateInit };
            const pc = viewerId ? peersRef.current.get(viewerId) : null;
            if (pc && candidate) {
              await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            }
          })
          .on("broadcast", { event: "viewer-leave" }, ({ payload }) => {
            const viewerId = String((payload as { viewerId?: string })?.viewerId ?? "");
            const pc = peersRef.current.get(viewerId);
            if (pc) {
              pc.close();
              peersRef.current.delete(viewerId);
              setViewerCount(peersRef.current.size);
            }
          })
          .subscribe();
      }

      setPhase("live");
    } catch (e) {
      setPhase("setup");
      setError(e instanceof Error ? e.message : "Canlı yayına geçilemedi.");
    }
  }

  async function endStream() {
    if (!videoId || phase !== "live") return;
    setPhase("ending");
    const supabase = createClient();

    if (roomRef.current) {
      void roomRef.current.send({ type: "broadcast", event: "stream-ended", payload: {} });
    }
    if (supabase) {
      const chatChan = supabase.channel(`live-chat:${videoId}`);
      chatChan.subscribe((st) => {
        if (st === "SUBSCRIBED") {
          void chatChan.send({ type: "broadcast", event: "ended", payload: {} });
          setTimeout(() => void supabase.removeChannel(chatChan), 500);
        }
      });
    }

    let replayPath: string | null = null;
    const durationS = Math.max(1, Math.round((Date.now() - startedAtMsRef.current) / 1000));

    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      await new Promise<void>((resolve) => {
        const rec = recorderRef.current!;
        rec.onstop = () => resolve();
        rec.stop();
      });
      recorderRef.current = null;
    }

    if (chunksRef.current.length > 0 && ownerId) {
      try {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const file = new File([blob], "replay.webm", { type: "video/webm" });
        const storagePath = `${ownerId}/${videoId}/source.webm`;
        await uploadVideoDirect({
          file,
          mime: "video/webm",
          storagePath,
          signal: new AbortController().signal,
          onProgress: () => {},
        });
        replayPath = `direct/${storagePath}`;
      } catch {
        // Even if saving the VOD fails, still mark the stream ended cleanly.
      }
      chunksRef.current = [];
    }

    await fetch("/api/live", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "end",
        videoId,
        replayPath,
        durationS,
        thumbnailUrl: thumbUrlRef.current,
      }),
    }).catch(() => {});

    if (supabase && roomRef.current) {
      void supabase.removeChannel(roomRef.current);
      roomRef.current = null;
    }
    stopLocalMedia();
    setPhase("ended");
  }

  return (
    <div className="mx-auto max-w-[1284px] px-4 py-6 sm:px-6" data-live-studio={phase}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LiveIcon className="h-7 w-7 text-[var(--mark)]" />
          <h1 className="text-[22px] font-normal leading-7 text-text">Canlı Yayın Kontrol Odası</h1>
          {phase === "live" && (
            <span className="ml-2 inline-flex items-center gap-1.5 rounded-[2px] bg-red px-2 py-0.5 text-[12px] font-medium uppercase text-white">
              <span className="h-2 w-2 rounded-full bg-white" />
              Canlı · {viewerCount} izleyici
            </span>
          )}
        </div>
        {watchUrl && phase === "live" && (
          <Link href={watchUrl} target="_blank" className="btn-text !text-[var(--link)]">
            İzleme sayfasını aç
          </Link>
        )}
      </div>

      {preview && (
        <div role="status" className="mb-4 rounded-[2px] border border-divider bg-surface px-4 py-3 text-[14px] text-text">
          <strong>Veritabanı bağlı değil</strong>: Canlı yayın açmak için sunucu bağlantısını başlatın.
        </div>
      )}

      {error && (
        <p role="alert" className="mb-4 rounded-[2px] border border-[var(--error)] bg-surface px-4 py-3 text-[14px] text-[var(--error)]">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          {/* Stream preview box */}
          <div className="overflow-hidden rounded-[2px] border border-divider bg-black">
            <div className="relative aspect-video w-full bg-black">
              {mode === "webrtc" ? (
                <>
                  <video
                    ref={videoPreviewRef}
                    muted
                    playsInline
                    className={`h-full w-full object-contain ${streamReady ? "block" : "hidden"}`}
                  />
                  {!streamReady && (
                    <div className="grid h-full w-full place-items-center p-6 text-center text-white">
                      <div>
                        <CameraIcon className="mx-auto h-12 w-12 text-[#909090]" />
                        <p className="mt-3 text-[16px]">Önizlemeyi başlatmak için kameranızı veya ekranınızı seçin</p>
                        <div className="mt-4 flex flex-wrap justify-center gap-3">
                          <button type="button" onClick={() => void enableDevice("camera")} className="btn-blue">
                            Kamera ve mikrofonu aç
                          </button>
                          <button
                            type="button"
                            onClick={() => void enableDevice("screen")}
                            className="inline-flex h-9 items-center rounded-[2px] border border-white/40 px-4 text-[14px] font-medium uppercase text-white hover:bg-white/10"
                          >
                            Ekran paylaş
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid h-full w-full place-items-center p-6 text-center text-white">
                  <div>
                    <LiveIcon className="mx-auto h-12 w-12 text-[var(--mark)]" />
                    <p className="mt-3 text-[16px]">Harici HLS (.m3u8) Yayın Modu</p>
                    <p className="mt-1 text-[13px] text-[#aaaaaa]">
                      OBS / MediaMTX / Cloudflare Stream üzerinden aldığınız HTTPS .m3u8 adresini aşağıya yapıştırın.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {mode === "webrtc" && streamReady && phase === "setup" && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#303030] bg-[#181818] px-4 py-2.5 text-[13px] text-white">
                <span>Kaynak: {sourceKind === "screen" ? "Ekran paylaşımı" : "Kamera ve mikrofon"}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void enableDevice("camera")}
                    className="rounded-[2px] px-2.5 py-1 text-[12px] uppercase hover:bg-white/10"
                  >
                    Kameraya geç
                  </button>
                  <button
                    type="button"
                    onClick={() => void enableDevice("screen")}
                    className="rounded-[2px] px-2.5 py-1 text-[12px] uppercase hover:bg-white/10"
                  >
                    Ekrana geç
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Stream configuration / controls */}
          {phase === "ended" ? (
            <div className="rounded-[2px] border border-divider bg-surface p-6 text-center">
              <p className="text-[20px] text-text">Yayın sona erdi</p>
              <p className="mt-1 text-[14px] text-text-2">
                Canlı yayınınız tamamlandı ve kaydedilen tekrar videosu kanalınıza eklendi.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {watchUrl && (
                  <Link href={watchUrl} className="btn-blue">
                    Yayın tekrarını izle
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPhase("setup");
                    setVideoId(null);
                    setWatchUrl(null);
                  }}
                  className="btn-text"
                >
                  Yeni yayın başlat
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-[2px] border border-divider bg-surface p-4 sm:p-6">
              {phase === "setup" && (
                <div className="mb-5 flex border-b border-divider">
                  <button
                    type="button"
                    onClick={() => setMode("webrtc")}
                    className={`h-10 border-b-2 px-4 text-[13px] font-medium uppercase ${
                      mode === "webrtc" ? "border-[var(--link)] text-[var(--link)]" : "border-transparent text-text-2"
                    }`}
                  >
                    Kamera / Ekran (Tarayıcı)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopLocalMedia();
                      setMode("hls");
                    }}
                    className={`h-10 border-b-2 px-4 text-[13px] font-medium uppercase ${
                      mode === "hls" ? "border-[var(--link)] text-[var(--link)]" : "border-transparent text-text-2"
                    }`}
                  >
                    OBS / Harici HLS (.m3u8)
                  </button>
                </div>
              )}

              <div className="space-y-4">
                <label className="block rounded-[4px] border border-[var(--input-border)] px-3 pb-2 pt-2 transition-colors focus-within:border-text">
                  <span className="block text-[12px] text-text-2">Başlık (zorunlu)</span>
                  <input
                    type="text"
                    value={title}
                    maxLength={TITLE_MAX}
                    disabled={phase !== "setup"}
                    placeholder="Yayınınızı anlatan bir başlık ekleyin"
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full bg-transparent text-[15px] text-text outline-none placeholder:text-text-3"
                  />
                </label>

                {mode === "hls" && (
                  <label className="block rounded-[4px] border border-[var(--input-border)] px-3 pb-2 pt-2 transition-colors focus-within:border-text">
                    <span className="block text-[12px] text-text-2">HLS Yayın Adresi (.m3u8)</span>
                    <input
                      type="url"
                      value={hlsUrl}
                      disabled={phase !== "setup"}
                      placeholder="https://example.com/live/stream.m3u8"
                      onChange={(e) => setHlsUrl(e.target.value)}
                      className="mt-1 w-full bg-transparent text-[15px] text-text outline-none placeholder:text-text-3"
                    />
                  </label>
                )}

                <label className="block rounded-[4px] border border-[var(--input-border)] px-3 pb-2 pt-2 transition-colors focus-within:border-text">
                  <span className="block text-[12px] text-text-2">Açıklama</span>
                  <textarea
                    rows={3}
                    value={description}
                    maxLength={DESCRIPTION_MAX}
                    disabled={phase !== "setup"}
                    placeholder="İzleyicilere yayınınızın konusunu anlatın"
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full resize-y bg-transparent text-[15px] text-text outline-none placeholder:text-text-3"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <label className="flex items-center gap-2 text-[14px] text-text">
                    <span className="text-text-2">Görünürlük:</span>
                    <select
                      value={visibility}
                      disabled={phase !== "setup"}
                      onChange={(e) => setVisibility(e.target.value as Visibility)}
                      className="h-9 rounded-[2px] border border-[var(--input-border)] bg-surface px-3 text-[14px] text-text outline-none"
                    >
                      <option value="public">Herkese açık</option>
                      <option value="unlisted">Liste dışı</option>
                    </select>
                  </label>

                  {phase === "setup" || phase === "starting" ? (
                    <button
                      type="button"
                      disabled={preview || phase === "starting"}
                      onClick={() => void goLive()}
                      className="inline-flex h-10 items-center gap-2 rounded-[2px] bg-red px-5 text-[14px] font-medium uppercase text-white hover:opacity-95 disabled:opacity-50"
                    >
                      <LiveIcon className="h-5 w-5" />
                      {phase === "starting" ? "Başlatılıyor..." : "Canlı yayına geç"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={phase === "ending"}
                      onClick={() => void endStream()}
                      className="inline-flex h-10 items-center gap-2 rounded-[2px] bg-red px-5 text-[14px] font-medium uppercase text-white hover:opacity-95 disabled:opacity-50"
                    >
                      {phase === "ending" ? "Bitiriliyor ve kaydediliyor..." : "Yayını bitir"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <aside>
          {videoId ? (
            <LiveChat videoId={videoId} isLive={phase === "live"} />
          ) : (
            <div className="flex h-[480px] flex-col items-center justify-center rounded-[2px] border border-divider bg-surface p-6 text-center">
              <LiveIcon className="h-12 w-12 text-text-3" />
              <p className="mt-3 text-[15px] font-medium text-text">Canlı sohbet burada görünecek</p>
              <p className="mt-1 text-[13px] text-text-2">
                Sohbet odasını açmak ve izleyicilere yayına başlamak için <strong>Canlı yayına geç</strong> düğmesine tıklayın.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
