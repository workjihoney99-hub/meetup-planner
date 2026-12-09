"use client";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { bestDates, dateLabel } from "@/lib/logic";
import { useMidpointInfo } from "@/lib/useMidpointInfo";
import HotspotCard from "./HotspotCard";

export default function ResultTab({ view, onShare }: { view: MeetingView; onShare: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const ranks = bestDates(meeting.dates, participants);
  const noDate = participants.filter((p) => p.slots.length === 0).map((p) => p.name);
  const noPlace = participants.filter((p) => !p.location).map((p) => p.name);
  const midInfo = useMidpointInfo(view.midpoint);
  const [open, setOpen] = useState<string | null>(view.hotspots[0]?.name ?? null);

  return (
    <section className="flex flex-col gap-3">
      <div className="card">
        <h2 className="font-bold">추천 날짜</h2>
        {ranks.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">아직 날짜를 고른 사람이 없어요.</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-2">
            {ranks.map((r, i) => {
              const all = total > 1 && r.count === total;
              return (
                <li key={r.date} className={`rounded-xl p-3 ${all ? "bg-emerald-50 ring-1 ring-emerald-300" : "bg-slate-50"}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{i + 1}. {dateLabel(r.date)}</span>
                    <span className={`shrink-0 text-sm font-bold ${all ? "text-emerald-700" : "text-indigo-700"}`}>{total}명 중 {r.count}명{all ? " 🎉" : ""}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.names.join(", ")}</p>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="card">
        <h2 className="font-bold">추천 핫플 지역</h2>
        {view.hotspots.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">출발지를 2명 이상 정하면 모두에게 공평한 번화가를 추천해드려요.</p>
        ) : (
          <>
            <p className="mt-1 text-xs text-slate-500">
              가장 먼 사람의 거리가 짧은 번화가 순이에요.
              {midInfo?.station && ` 정확한 중간지점은 ${midInfo.station.name} 근처예요.`}
            </p>
            <ol className="mt-2 flex flex-col gap-2">
              {view.hotspots.map((h, i) => (
                <HotspotCard key={h.name} spot={h} rank={i + 1} open={open === h.name} onToggle={() => setOpen(open === h.name ? null : h.name)} />
              ))}
            </ol>
          </>
        )}
      </div>

      {(noDate.length > 0 || noPlace.length > 0) && (
        <div className="card text-sm">
          <h2 className="font-bold">아직 안 한 사람</h2>
          {noDate.length > 0 && <p className="mt-1">날짜: {noDate.join(", ")}</p>}
          {noPlace.length > 0 && <p className="mt-1">출발지: {noPlace.join(", ")}</p>}
          <button className="btn-kakao mt-3 w-full" onClick={onShare}>카카오톡으로 다시 알리기</button>
        </div>
      )}
    </section>
  );
}
