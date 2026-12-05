import { getCurrentUser } from "@/lib/auth";
import { flagOn } from "@/lib/flags";
import { createClient } from "@/lib/supabase/server";
import { createUploadDb } from "@/lib/upload/db";
import { statusForCode } from "@/lib/upload/handlers";
import {
  detailsProblem,
  fileProblemCode,
  isUuid,
  uploadErrorText,
  type Details,
  type Visibility,
} from "@/lib/upload/rules";

const headers = { "Cache-Control": "no-store" };

function fail(status: number, code: string, message?: string) {
  return Response.json({ error: code, message: message ?? uploadErrorText(code) }, { status, headers });
}

/**
 * Serverless Supabase Storage upload lifecycle when Cloudflare R2 is not set:
 *   action = "start"    -> creates the video row and returns its storage path
 *   action = "complete" -> verifies the file in Supabase Storage and marks it ready
 *   action = "abort"    -> cleans up partial storage files and abandons the row
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return fail(503, "no_db");

  const user = await getCurrentUser();
  if (!user) return fail(401, "not_signed_in");
  if (!(await flagOn("upload", user.id))) return fail(403, "upload_off");

  const raw = await request.json().catch(() => null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(400, "bad_request", "Invalid upload request.");
  const body = raw as Record<string, unknown>;
  const action = body.action;
  const db = createUploadDb(supabase);

  if (action === "start") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const bytes = typeof body.bytes === "number" ? body.bytes : NaN;
    const mime = typeof body.mime === "string" ? body.mime : "";
    const problem = fileProblemCode({ name: "", type: mime, size: bytes });
    if (problem) return fail(statusForCode(problem), problem);
    if (!title) return fail(400, "title_invalid");

    const created = await db.createUpload(title.slice(0, 100), bytes, mime);
    if ("error" in created) return fail(statusForCode(created.error), created.error);

    // key is "uploads/<owner>/<videoId>/source.<ext>"; strip "uploads/" inside the videos bucket.
    const storagePath = created.key.replace(/^uploads\//, "");
    return Response.json(
      { videoId: created.videoId, ownerId: user.id, storagePath },
      { status: 200, headers },
    );
  }

  if (action === "complete") {
    const videoId = typeof body.videoId === "string" ? body.videoId.toLowerCase() : "";
    if (!isUuid(videoId)) return fail(400, "bad_video_id");

    const details: Details = {
      title: typeof body.title === "string" ? body.title.trim() : "",
      description: typeof body.description === "string" ? body.description : "",
      visibility: (body.visibility as Visibility) ?? "public",
    };
    const badDetails = detailsProblem(details);
    if (badDetails) return fail(400, "bad_details", badDetails);

    const video = await db.getVideo(videoId);
    if (!video || video.ownerId !== user.id || !video.sourceKey) return fail(404, "not_found");

    const folder = `${user.id}/${videoId}`;
    const fileName = video.sourceKey.split("/").pop() ?? "source.mp4";
    const { data: objects, error: listErr } = await supabase.storage.from("videos").list(folder, { limit: 10 });
    if (listErr || !objects?.some((o) => o.name === fileName)) {
      await db.abandonUpload(videoId, "file missing in storage");
      return fail(422, "size_mismatch", "Uploaded video file was not found in Supabase Storage.");
    }

    const durationS = typeof body.durationS === "number" && Number.isFinite(body.durationS) && body.durationS > 0 ? body.durationS : null;
    const width = typeof body.width === "number" && Number.isInteger(body.width) && body.width > 0 ? body.width : null;
    const height = typeof body.height === "number" && Number.isInteger(body.height) && body.height > 0 ? body.height : null;
    const rawThumb = typeof body.thumbnailUrl === "string" ? body.thumbnailUrl.trim() : "";
    const relIdx = rawThumb.indexOf("/storage/v1/object/public/");
    const thumbnailUrl =
      relIdx >= 0
        ? rawThumb.slice(relIdx)
        : rawThumb.startsWith("https://") || rawThumb.startsWith("http://")
          ? rawThumb
          : null;

    const { error } = await supabase.rpc("complete_direct_upload", {
      video_id: videoId,
      title: details.title,
      description: details.description,
      visibility: details.visibility,
      duration_s: durationS,
      width,
      height,
      thumbnail_url: thumbnailUrl,
    });
    if (error) {
      const code = error.message || "failed";
      return fail(statusForCode(code), code, error.message);
    }

    return Response.json(
      { videoId, status: "ready", watchUrl: `/watch?v=${videoId}`, readyImmediately: true },
      { status: 200, headers },
    );
  }

  if (action === "abort") {
    const videoId = typeof body.videoId === "string" ? body.videoId.toLowerCase() : "";
    if (!isUuid(videoId)) return fail(400, "bad_video_id");
    const folder = `${user.id}/${videoId}`;
    const { data: vids } = await supabase.storage.from("videos").list(folder, { limit: 20 });
    if (vids?.length) {
      await supabase.storage.from("videos").remove(vids.map((f) => `${folder}/${f.name}`)).catch(() => undefined);
    }
    const { data: thumbs } = await supabase.storage.from("thumbnails").list(folder, { limit: 20 });
    if (thumbs?.length) {
      await supabase.storage.from("thumbnails").remove(thumbs.map((f) => `${folder}/${f.name}`)).catch(() => undefined);
    }
    await db.abandonUpload(videoId, "cancelled");
    return Response.json({ videoId, status: "failed" }, { status: 200, headers });
  }

  return fail(400, "bad_action", "Unknown upload action.");
}
