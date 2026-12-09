"use client";

import type { MeetingView } from "@/lib/types";
import { bestRanges, dateLabel, minuteToLabel } from "@/lib/logic";
import { useMidpointInfo } from "@/lib/useMidpointInfo";

export default function ResultTab({ view, onShare }: { view: MeetingView; onShare: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const ranges = bestRanges(meeting.dates, meeting.startMinute, meeting.endMinute, meeting.slotMinutes, participants);
  const noTime = participants.filter((p) => p.slots.length === 0).map((p) => p.name);
  const noPlace = participants.filter((p) => !p.location).map((p) => p.name);
  const midInfo = useMidpointInfo(view.midpoint);

  return (
    <section className="flex flex-col gap-3">
      <div className="card">
        <h2 className="font-bold">추천 시간</h2>
        {ranges.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">아직 시간을 고른 사람이 없어요.</p>
        ) : (
          <ol className="mt-2 flex flex-col gap-2">
            {ranges.map((r, i) => {
              const all = total > 1 && r.count === total;
              return (
                <li key={`${r.date}-${r.startMinute}`} className={`rounded-xl p-3 ${all ? "bg-emerald-50 ring-1 ring-emerald-300" : "bg-slate-50"}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{i + 1}. {dateLabel(r.date)} {minuteToLabel(r.startMinute)}~{minuteToLabel(r.endMinute)}</span>
                    <span className={`shrink-0 text-sm font-bold ${all ? "text-emerald-700" : "text-indigo-700"}`}>{total}명 중 {r.count}명{all ? " 🎉" : ""}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.names.join(", ")}</p>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="card text-sm">
        <h2 className="font-bold">만나기 좋은 곳</h2>
        {view.midpoint ? (
          <p className="mt-2">
            {midInfo?.station ? <>중간지점에서 가장 가까운 역은 <b>{midInfo.station.name}</b>이에요{midInfo.region ? ` (${midInfo.region})` : ""}.</>
              : midInfo?.region ? <>중간지점은 <b>{midInfo.region}</b> 근처예요.</>
              : "중간지점을 계산했어요. 장소 탭의 지도에서 확인하세요."}
          </p>
        ) : (
          <p className="mt-2 text-slate-500">출발지를 2명 이상 정하면 중간지점을 알려드려요.</p>
        )}
      </div>

      {(noTime.length > 0 || noPlace.length > 0) && (
        <div className="card text-sm">
          <h2 className="font-bold">아직 안 한 사람</h2>
          {noTime.length > 0 && <p className="mt-1">시간: {noTime.join(", ")}</p>}
          {noPlace.length > 0 && <p className="mt-1">출발지: {noPlace.join(", ")}</p>}
          <button className="btn-kakao mt-3 w-full" onClick={onShare}>카카오톡으로 다시 알리기</button>
        </div>
      )}
    </section>
  );
}
