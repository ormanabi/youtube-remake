"use client";

import Link from "next/link";
import { compact } from "@/lib/stats/chart";
import { retentionCurve } from "@/lib/stats/retention";
import {
  averagePercent,
  averageViewS,
  clock,
  dayLabel,
  dayTitle,
  likeShare,
  percent,
  SOURCE_LABELS,
  type HourPoint,
} from "@/lib/stats/rules";
import type { VideoAnalytics } from "@/lib/stats/types";
import { watchHours } from "@/lib/studio/types";
import { BarChart, LineChart } from "./Charts";
import { BackTitle, Card, RangePicker, RealtimeCard, Tile, Tiles, TR_RANGES, trViewsText } from "./Parts";

const n = (v: number) => Math.max(0, Math.floor(v)).toLocaleString("tr-TR");

/** /studio/video/<id>/analytics: one video's numbers, the 2020 "Video analytics". */
export function VideoAnalyticsView({ data, realtime, live }: { data: VideoAnalytics; realtime: HourPoint[]; live: boolean }) {
  const { video, totals, daily, retention, sources } = data;
  const avg = averageViewS(totals.watchS, totals.views);
  const avgPct = averagePercent(totals.watchS, totals.views, video.durationS);
  const share = likeShare(totals.likes, totals.dislikes);
  const curve = retentionCurve(retention);
  const sourceViews = sources.reduce((s, x) => s + x.views, 0);
  const sourceMax = Math.max(1, ...sources.map((s) => s.views));

  return (
    <div data-video-analytics={video.id}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <BackTitle href="/studio/content" label="Kanal içeriğine dön" title="Video analizleri" />
        <RangePicker range={data.range} from={data.from} to={data.to} />
      </div>

      <div className="mb-6 flex items-center gap-4">
        <span className="relative aspect-video w-[120px] shrink-0 overflow-hidden rounded-[2px] bg-skeleton">
          {video.thumbnail && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={video.thumbnail} alt="" className="h-full w-full object-cover" />
          )}
          {video.durationS ? (
            <span className="absolute bottom-0.5 right-0.5 rounded-[2px] bg-black/80 px-1 text-[11px] text-white">{clock(video.durationS)}</span>
          ) : null}
        </span>
        <div className="min-w-0">
          <p className="line-clamp-2 text-[15px] text-text" data-video-title>
            {video.title}
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-[13px]">
            <Link href={`/studio/video/${video.id}/edit`} className="font-medium uppercase text-[var(--studio-accent)] hover:underline">
              Ayrıntılar
            </Link>
            <Link href={video.isShort ? `/shorts/${video.id}` : `/watch?v=${video.id}`} className="font-medium uppercase text-[var(--studio-accent)] hover:underline">
              Videoyu izle
            </Link>
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <Tiles>
            <Tile name="views" label="Görüntüleme" value={n(totals.views)} note={`${n(totals.viewers)} tekil izleyici`} />
            <Tile name="watch" label="İzlenme süresi (saat)" value={watchHours(totals.watchS)} />
            <Tile name="duration" label="Ortalama izlenme süresi" value={clock(avg)} note={avgPct === null ? undefined : `videonun ${percent(avgPct)} kadarı`} />
          </Tiles>

          <Card title="Görüntüleme" hint={TR_RANGES[data.range]} name="views-chart">
            <LineChart
              label="Günlük görüntüleme"
              points={daily.map((d) => ({ label: dayLabel(d.day), value: d.views, title: dayTitle(d.day), text: trViewsText(d.views) }))}
            />
          </Card>

          <Card title="İzlenme süresi (saat)" hint={TR_RANGES[data.range]} name="watch-chart">
            <BarChart
              label="Günlük saat cinsinden izlenme süresi"
              tickFormat={(v) => compact(v)}
              points={daily.map((d) => ({ label: dayLabel(d.day), value: d.watchS / 3600, title: dayTitle(d.day), text: `${watchHours(d.watchS)} saat` }))}
            />
          </Card>

          <Card
            title="Kitleyi elde tutma"
            hint={
              curve.length
                ? `Toplam ${n(retention.viewers)} izleyiciden her noktada kaç kişinin izlemeye devam ettiği`
                : "Her noktada kaç izleyicinin izlemeye devam ettiği"
            }
            name="retention"
          >
            {curve.length === 0 || !video.durationS ? (
              <p className="py-6 text-center text-[14px] text-text-2" data-retention-empty>
                Bu dönemde grafiği çizmek için henüz yeterli izlenme verisi yok.
              </p>
            ) : (
              <LineChart
                label="Kitleyi elde tutma oranı"
                max={100}
                whole
                tickFormat={(v) => `${v}%`}
                points={curve.map((p) => ({
                  label: clock(((video.durationS ?? 0) * p.at) / 100),
                  value: p.share,
                  title: p.at === 100 ? `Bitiş (${clock(video.durationS ?? 0)})` : `${clock(((video.durationS ?? 0) * p.at) / 100)} (%${p.at})`,
                  text: `${percent(p.share)} izlemeye devam ediyor`,
                }))}
              />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <RealtimeCard initial={realtime} videoId={video.id} live={live} />

          <Card title="Etkileşim" hint={TR_RANGES[data.range]} name="engagement">
            <div className="flex justify-between py-2 text-[14px]">
              <span className="text-text-2">Beğeni</span>
              <span className="text-text" data-likes>
                {n(totals.likes)}
              </span>
            </div>
            <div className="flex justify-between border-t border-divider py-2 text-[14px]">
              <span className="text-text-2">Beğenmeme</span>
              <span className="text-text" data-dislikes>
                {n(totals.dislikes)}
              </span>
            </div>
            <div className="border-t border-divider py-2 text-[14px]">
              <div className="flex justify-between">
                <span className="text-text-2">Beğeni oranı</span>
                <span className="text-text" data-like-share>
                  {share === null ? "Henüz yok" : percent(share)}
                </span>
              </div>
              {share !== null && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--progress-track)]" aria-hidden>
                  <div className="h-full rounded-full bg-[var(--studio-accent)]" style={{ width: `${share}%` }} />
                </div>
              )}
            </div>
            <div className="flex justify-between border-t border-divider py-2 text-[14px]">
              <span className="text-text-2">Yorum</span>
              <span className="text-text" data-comments>
                {n(totals.comments)}
              </span>
            </div>
          </Card>

          {/* Only when the view pings carried a source; no made up rows. */}
          {sources.length > 0 && (
            <Card title="Trafik kaynakları" hint={`İzleyicilerin bu videoyu bulma şekli, ${TR_RANGES[data.range].toLowerCase()}`} name="sources">
              <ul className="space-y-3" data-sources>
                {sources.map((s) => (
                  <li key={s.source} data-source={s.source}>
                    <div className="flex justify-between gap-3 text-[13px]">
                      <span className="truncate text-text">{SOURCE_LABELS[s.source]}</span>
                      <span className="shrink-0 text-text-2">
                        {n(s.views)} · {percent(sourceViews ? (s.views / sourceViews) * 100 : 0)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-[var(--progress-track)]" aria-hidden>
                      <div className="h-full rounded-full bg-[var(--studio-accent)]" style={{ width: `${(s.views / sourceMax) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
