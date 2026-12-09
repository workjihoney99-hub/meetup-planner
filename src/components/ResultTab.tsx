"use client";

import { useEffect, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { bestDates, dateLabel } from "@/lib/logic";
import { api, loadHostKey, loadMyLocation, type MyLocation } from "@/lib/client";
import HotspotCard from "./HotspotCard";

export default function ResultTab({ view, onShare, onSaved }: { view: MeetingView; onShare: () => void; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const ranks = bestDates(meeting.dates, participants);
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostKey(loadHostKey(meeting.id));
    setMyLoc(loadMyLocation(meeting.id));
  }, [meeting.id]);

  // 확정 전에는 현재 1위를 임시 결과로 보여준다
  const dateConfirmed = !!meeting.finalDate;
  const finalDate = meeting.finalDate ?? ranks[0]?.date ?? null;
  const finalDateNames = finalDate ? participants.filter((p) => p.slots.includes(finalDate)).map((p) => p.name) : [];
  const spotConfirmed = !!view.finalSpotInfo;
  const finalSpot = view.finalSpotInfo ?? view.hotspots[0] ?? null;
  const noDate = participants.filter((p) => p.slots.length === 0).map((p) => p.name);
  const noPlace = participants.filter((p) => !p.location).map((p) => p.name);

  async function confirm(change: { date?: string | null; spot?: string | null }) {
    if (!hostKey) return;
    setBusy(true);
    setMsg("");
    try {
      await api.setFinal(meeting.id, hostKey, change);
      onSaved();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "확정하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  const badge = (ok: boolean) => (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>
      {ok ? "확정" : "임시 1위"}
    </span>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="card flex flex-col gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500">📅 날짜 {badge(dateConfirmed)}</div>
          {finalDate ? (
            <>
              <p className="mt-1 text-2xl font-bold">{dateLabel(finalDate)}</p>
              <p className="text-sm text-slate-600">{total}명 중 {finalDateNames.length}명 가능 · {finalDateNames.join(", ")}</p>
            </>
          ) : (
            <p className="mt-1 text-slate-500">아직 날짜를 고른 사람이 없어요.</p>
          )}
        </div>
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500">📍 지역 {badge(spotConfirmed)}</div>
          {finalSpot ? (
            <div className="mt-1">
              <HotspotCard purpose={meeting.purpose} spot={finalSpot} label={finalSpot.name} open={open} onToggle={() => setOpen(!open)} myLoc={myLoc} highlight />
            </div>
          ) : (
            <p className="mt-1 text-slate-500">출발지를 2명 이상 정하면 지역을 추천해드려요.</p>
          )}
        </div>
        {!hostKey && (!dateConfirmed || !spotConfirmed) && (
          <p className="text-xs text-slate-500">모임을 만든 사람이 날짜와 지역을 확정하면 여기에 결과로 고정돼요.</p>
        )}
      </div>

      {hostKey && (
        <div className="card flex flex-col gap-3 border-indigo-200">
          <h2 className="font-bold">👑 방장 메뉴: 확정하기</h2>
          <div>
            <p className="mb-1 text-sm font-semibold text-slate-700">날짜 후보</p>
            {ranks.length === 0 ? <p className="text-xs text-slate-500">아직 고른 사람이 없어요.</p> : (
              <ul className="flex flex-col gap-1">
                {ranks.map((r) => (
                  <li key={r.date} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span>{dateLabel(r.date)} <span className="text-slate-500">· {total}명 중 {r.count}명</span></span>
                    {meeting.finalDate === r.date
                      ? <button className="text-xs text-rose-600 underline" disabled={busy} onClick={() => confirm({ date: null })}>확정 취소</button>
                      : <button className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white" disabled={busy} onClick={() => confirm({ date: r.date })}>이 날로 확정</button>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold text-slate-700">지역 후보</p>
            {view.hotspots.length === 0 ? <p className="text-xs text-slate-500">출발지가 2명 이상 모이면 나와요.</p> : (
              <ul className="flex flex-col gap-1">
                {view.hotspots.map((h) => (
                  <li key={h.name} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span>{h.name} <span className="text-slate-500">· 최대 {h.maxKm}km</span></span>
                    {meeting.finalSpot === h.name
                      ? <button className="text-xs text-rose-600 underline" disabled={busy} onClick={() => confirm({ spot: null })}>확정 취소</button>
                      : <button className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white" disabled={busy} onClick={() => confirm({ spot: h.name })}>이 지역으로 확정</button>}
                  </li>
                ))}
              </ul>
            )}
            {meeting.finalSpot && !view.hotspots.some((h) => h.name === meeting.finalSpot) && (
              <p className="mt-1 text-xs text-slate-500">확정한 {meeting.finalSpot}은(는) 지금 추천 3곳에는 없지만 결과로 유지돼요.{" "}
                <button className="text-rose-600 underline" onClick={() => confirm({ spot: null })}>확정 취소</button></p>
            )}
          </div>
          {msg && <p className="text-xs text-rose-600">{msg}</p>}
        </div>
      )}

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
