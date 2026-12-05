"use client";

import Link from "next/link";
import { compact } from "@/lib/stats/chart";
import { clock, dayLabel, dayTitle, signed, type HourPoint } from "@/lib/stats/rules";
import type { ChannelAnalytics } from "@/lib/stats/types";
import { watchHours } from "@/lib/studio/types";
import { SnipsIcon } from "../../icons";
import { BarChart, LineChart } from "./Charts";
import { Card, RangePicker, RealtimeCard, Tile, Tiles, TR_RANGES, trViewsText } from "./Parts";

const n = (v: number) => Math.max(0, Math.floor(v)).toLocaleString("tr-TR");
const hours = (s: number) => Math.max(0, s) / 3600;

/** /studio/analytics: the 2020 "Channel analytics" overview. */
export function ChannelAnalyticsView({ data, realtime, live }: { data: ChannelAnalytics; realtime: HourPoint[]; live: boolean }) {
  const { totals, daily, top } = data;
  const net = totals.subsGained - totals.subsLost;
  return (
    <div data-channel-analytics={data.range}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[24px] font-normal leading-8 text-text">Kanal analizleri</h1>
        <RangePicker range={data.range} from={data.from} to={data.to} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <div>
            <p className="mb-3 text-[15px] text-text">
              Kanalınız {TR_RANGES[data.range].toLowerCase()} içinde <span className="font-medium">{trViewsText(totals.views)}</span> aldı
            </p>
            <Tiles>
              <Tile name="views" label="Görüntüleme" value={n(totals.views)} />
              <Tile name="watch" label="İzlenme süresi (saat)" value={watchHours(totals.watchS)} />
              <Tile name="subscribers" label="Aboneler" value={signed(net)} note={`${n(totals.subsGained)} kazanılan, ${n(totals.subsLost)} kaybedilen`} />
              <Tile name="audience" label="Tahmini kitle" value={n(totals.viewers)} note="Tekil izleyiciler" />
            </Tiles>
          </div>

          <Card title="Görüntüleme" hint="Günlük sayılan görüntülemeler" name="views-chart">
            <LineChart
              label="Günlük görüntüleme"
              points={daily.map((d) => ({ label: dayLabel(d.day), value: d.views, title: dayTitle(d.day), text: trViewsText(d.views) }))}
            />
          </Card>

          <Card title="İzlenme süresi (saat)" hint="Günlük izlenen saat" name="watch-chart">
            <BarChart
              label="Günlük saat cinsinden izlenme süresi"
              tickFormat={(v) => compact(v)}
              points={daily.map((d) => ({
                label: dayLabel(d.day),
                value: hours(d.watchS),
                title: dayTitle(d.day),
                text: `${watchHours(d.watchS)} saat`,
              }))}
            />
          </Card>

          <Card title="En çok izlenen videolar" hint={`Görüntülemeye göre, ${TR_RANGES[data.range].toLowerCase()}`} name="top">
            {top.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-text-2" data-top-empty>
                Bu dönemde henüz görüntüleme yok.
              </p>
            ) : (
              <ol className="-mx-6" data-top-videos>
                <li className="hidden grid-cols-[32px_minmax(0,1fr)_110px_110px] gap-4 border-b border-divider px-6 pb-2 text-[12px] text-text-2 sm:grid">
                  <span />
                  <span>Video</span>
                  <span className="text-right">Görüntüleme</span>
                  <span className="text-right">İzlenme süresi (saat)</span>
                </li>
                {top.map((v, i) => (
                  <li
                    key={v.id}
                    className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3 border-b border-divider px-6 py-2 last:border-0 sm:grid-cols-[32px_minmax(0,1fr)_110px_110px] sm:gap-4"
                    data-top-video={v.id}
                  >
                    <span className="text-[13px] text-text-2">{i + 1}</span>
                    <Link href={`/studio/video/${v.id}/analytics?range=${data.range}`} className="flex min-w-0 items-center gap-3 hover:underline">
                      <span className="relative hidden aspect-video w-[88px] shrink-0 overflow-hidden rounded-[2px] bg-skeleton sm:block">
                        {v.thumbnail && (
                          // A signed R2 link that changes on every load: next/image would only get in the way.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.thumbnail} alt="" className="h-full w-full object-cover" />
                        )}
                        {v.durationS ? (
                          <span className="absolute bottom-0.5 right-0.5 rounded-[2px] bg-black/80 px-1 text-[11px] text-white">{clock(v.durationS)}</span>
                        ) : null}
                      </span>
                      <span className="flex min-w-0 items-center gap-1 text-[13px] leading-[18px] text-text">
                        {v.isShort && <SnipsIcon className="h-4 w-4 shrink-0 text-[var(--mark)]" />}
                        <span className="line-clamp-2">{v.title}</span>
                      </span>
                    </Link>
                    <span className="text-right text-[13px] text-text" data-top-views>
                      {n(v.views)}
                      <span className="text-text-2 sm:hidden"> görüntüleme</span>
                    </span>
                    <span className="hidden text-right text-[13px] text-text sm:block">{watchHours(v.watchS)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <RealtimeCard initial={realtime} live={live} />
          <Card title="Aboneler" hint={TR_RANGES[data.range]} name="subscribers">
            <p className="text-[26px] leading-8 text-text" data-current-subscribers>
              {n(data.channel?.subscribers ?? 0)}
            </p>
            <p className="mb-3 text-[12px] text-text-2">Mevcut aboneler</p>
            <div className="flex justify-between border-t border-divider py-2 text-[14px]">
              <span className="text-text-2">Kazanılan</span>
              <span className="text-text">{n(totals.subsGained)}</span>
            </div>
            <div className="flex justify-between border-t border-divider py-2 text-[14px]">
              <span className="text-text-2">Kaybedilen</span>
              <span className="text-text">{n(totals.subsLost)}</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
