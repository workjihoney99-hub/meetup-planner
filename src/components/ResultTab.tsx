"use client";

import { useEffect, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { bestDates } from "@/lib/logic";
import { dayLabel, weekdayLong } from "@/lib/dates";
import { api, loadHostKey, loadMyLocation, meetingUrl, type MyLocation } from "@/lib/client";
import { directionsUrl, loadKakaoShare } from "@/lib/kakao";
import EditPlacesSheet from "./EditPlacesSheet";
import Icon from "./Icon";
import HotspotCard from "./HotspotCard";
import { AvatarStack } from "./Avatars";

export default function ResultTab({ view, onShare, onSaved }: { view: MeetingView; onShare: () => void; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const ranks = bestDates(meeting.dates, participants);
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [openName, setOpenName] = useState<string | null>(view.finalSpotInfo?.name ?? view.hotspots[0]?.name ?? null);
  const [showOthers, setShowOthers] = useState(false);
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
  const mode = meeting.placeMode ?? "recommend";
  const finalSpot = mode === "recommend" ? view.finalSpotInfo ?? view.hotspots[0] ?? null : null;
  // 투표 방식: 표가 많은 순 (같으면 넣은 순)
  const votesOf = (id: string) => participants.filter((p) => p.votes.includes(id)).map((p) => p.name);
  const ranked = [...meeting.places].sort((x, y) => votesOf(y.id).length - votesOf(x.id).length);
  const leadPlace = mode === "fixed" ? meeting.places[0] ?? null
    : mode === "vote" ? view.finalPlace ?? (ranked[0] && votesOf(ranked[0].id).length > 0 ? ranked[0] : null) : null;
  const spotConfirmed = mode === "recommend" ? !!view.finalSpotInfo : mode === "fixed" ? true : !!view.finalPlace;
  const allConfirmed = dateConfirmed && spotConfirmed;
  const [editing, setEditing] = useState(false);
  const noDate = participants.filter((p) => p.slots.length === 0).map((p) => p.name);
  const noPlace = mode === "recommend" ? participants.filter((p) => !p.location).map((p) => p.name)
    : mode === "vote" ? participants.filter((p) => p.votes.length === 0).map((p) => p.name) : [];
  const placeWord = mode === "vote" ? "장소 투표" : "출발지";
  const waiting = [...new Set([...noDate, ...noPlace])];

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

  async function shareResult() {
    const url = meetingUrl(meeting.id);
    const text = [
      allConfirmed ? `${meeting.title} 약속이 정해졌어요` : `${meeting.title} 지금까지 결과`,
      finalDate ? `날짜: ${dayLabel(finalDate)} ${weekdayLong(finalDate)}` : "날짜: 아직",
      leadPlace ? `장소: ${leadPlace.name}` : finalSpot ? `장소: ${finalSpot.name} (${finalSpot.anchor})` : "장소: 아직",
    ].join("\n");
    try {
      const Kakao = await loadKakaoShare();
      Kakao.Share.sendDefault({ objectType: "text", text, link: { mobileWebUrl: url, webUrl: url }, buttonTitle: "자세히 보기" });
    } catch {
      if (navigator.share) {
        navigator.share({ title: meeting.title, text, url }).catch(() => {});
      } else {
        await navigator.clipboard.writeText(`${text}\n${url}`).catch(() => {});
        setMsg("결과를 복사했어요. 단톡방에 붙여넣어 주세요.");
      }
    }
  }

  const others = view.hotspots.filter((h) => h.name !== view.finalSpotInfo?.name);

  function spotCard(h: NonNullable<typeof finalSpot>, rank: number | undefined, highlight: boolean) {
    const isFinal = meeting.finalSpot === h.name;
    return (
      <HotspotCard key={h.name} purpose={meeting.purpose} spot={h} rank={rank} myLoc={myLoc} highlight={highlight}
        open={openName === h.name} onToggle={() => setOpenName(openName === h.name ? null : h.name)}>
        {hostKey && (
          <div className="-mt-1 px-5 pb-4">
            {isFinal
              ? <button className="text-[13px] text-slate-500 underline underline-offset-2" disabled={busy} onClick={() => confirm({ spot: null })}>확정 취소</button>
              : <button className="rounded-full border border-ink px-3.5 py-1.5 text-[13px] font-semibold" disabled={busy} onClick={() => confirm({ spot: h.name })}>이 동네로 확정</button>}
          </div>
        )}
      </HotspotCard>
    );
  }

  const status = (ok: boolean) => (
    <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${ok ? "bg-white text-ink" : "bg-white/10 text-white/70"}`}>
      {ok ? "확정" : "투표 중"}
    </span>
  );

  return (
    <section className="flex flex-col">
      <h2 className="title">{allConfirmed ? "약속이 정해졌어요" : (mode === "fixed" ? "지금은 이 날이 1등이에요" : mode === "vote" ? "지금은 이 날, 이곳이 1등이에요" : "지금은 이 날, 이 동네가 1등이에요")}</h2>
      <p className="subtitle mt-1.5">
        {allConfirmed ? "아래 버튼으로 단톡방에 알려주세요." : hostKey ? (mode === "fixed" ? "마음에 들면 아래에서 날짜를 확정해주세요." : "마음에 들면 아래에서 날짜와 장소를 확정해주세요.") : "모임을 만든 사람이 확정하면 고정돼요."}
      </p>

      {/* 약속 티켓 */}
      <div className="mt-5 overflow-hidden rounded-3xl bg-ink text-white">
        <div className="px-6 pb-6 pt-5">
          <div className="flex items-center justify-between text-[13px] text-white/50">
            <span>언제</span>{status(dateConfirmed)}
          </div>
          {finalDate ? (
            <>
              <p className="tnum mt-2 text-[40px] font-bold leading-none tracking-[-0.045em]">{dayLabel(finalDate)}</p>
              <p className="mt-2 text-[17px] font-medium text-white/80">{weekdayLong(finalDate)}</p>
            </>
          ) : <p className="mt-2 text-[17px] text-white/60">아직 날짜를 고른 사람이 없어요</p>}
        </div>

        <div className="relative h-0 border-t-2 border-dashed border-white/15">
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-paper" />
          <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-paper" />
        </div>

        <div className="px-6 pb-6 pt-5">
          <div className="flex items-center justify-between text-[13px] text-white/50">
            <span>어디서</span>{status(spotConfirmed)}
          </div>
          {mode !== "recommend" ? (leadPlace ? (
            <>
              <p className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.04em]">{leadPlace.name}</p>
              <p className="mt-1 text-[15px] text-white/70">
                {mode === "vote" && !view.finalPlace ? `${votesOf(leadPlace.id).length}명이 골랐어요` : leadPlace.address || leadPlace.category}
              </p>
            </>
          ) : <p className="mt-2 text-[17px] text-white/60">아직 장소 투표가 없어요</p>) : finalSpot ? (
            <>
              <p className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.04em]">{finalSpot.name}</p>
              <p className="mt-1 text-[15px] text-white/70">{finalSpot.anchor} 근처, 가장 먼 사람도 {finalSpot.maxKm}km</p>
            </>
          ) : <p className="mt-2 text-[17px] text-white/60">두 명 이상 출발지를 정하면 추천해드려요</p>}

          {finalDateNames.length > 0 && (
            <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-5">
              <AvatarStack names={finalDateNames} size={28} max={6} ring="ring-ink" />
              <p className="text-sm text-white/70">{total}명 중 {finalDateNames.length}명이 와요</p>
            </div>
          )}
        </div>
      </div>

      <button className="btn-kakao mt-3" onClick={shareResult}>카카오톡으로 결과 보내기</button>
      {msg && <p className="mt-2 text-center text-[13px] text-slate-600">{msg}</p>}

      {hostKey && ranks.length > 0 && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">날짜 확정하기</h3>
          <p className="mt-1 text-sm text-slate-500">모임을 만든 사람에게만 보여요.</p>
          <ul className="mt-3 divide-y divide-line">
            {ranks.map((r) => (
              <li key={r.date} className="flex items-center gap-3 py-3">
                <span className="tnum flex-1 font-semibold">{dayLabel(r.date)} <span className="font-normal text-slate-500">{weekdayLong(r.date)}</span></span>
                <span className="tnum text-sm text-slate-500">{r.count}/{total}명</span>
                {meeting.finalDate === r.date
                  ? <button className="w-[4.5rem] text-[13px] text-slate-500 underline underline-offset-2" disabled={busy} onClick={() => confirm({ date: null })}>취소</button>
                  : <button className="w-[4.5rem] rounded-full border border-ink py-1.5 text-[13px] font-semibold" disabled={busy} onClick={() => confirm({ date: r.date })}>확정</button>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode === "fixed" && leadPlace && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">만날 장소</h3>
          <div className="card mt-3">
            <p className="text-[17px] font-bold">{leadPlace.name}</p>
            <p className="mt-0.5 text-[13px] text-slate-500">{[leadPlace.category, leadPlace.address].filter(Boolean).join(", ")}</p>
            <div className="mt-4 flex gap-2">
              {leadPlace.url && <a href={leadPlace.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-sm font-semibold"><Icon name="external" size={16} />상세 보기</a>}
              <a href={directionsUrl(leadPlace, myLoc ? { name: "내 출발지", lat: myLoc.lat, lng: myLoc.lng } : null)} target="_blank" rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-sm font-semibold"><Icon name="route" size={16} />길찾기</a>
            </div>
            {hostKey && <button className="mt-3 text-[13px] text-slate-500 underline underline-offset-2" onClick={() => setEditing(true)}>장소 바꾸기</button>}
          </div>
        </div>
      )}

      {mode === "vote" && meeting.places.length > 0 && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">장소 투표 결과</h3>
          {hostKey && <p className="mt-1 text-sm text-slate-500">마음에 드는 곳을 확정해주세요.</p>}
          <ul className="mt-3 divide-y divide-line">
            {ranked.map((x) => {
              const n = votesOf(x.id).length;
              const isFinal = meeting.finalSpot === x.id;
              return (
                <li key={x.id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{x.name}</span>
                    <span className="block truncate text-[13px] text-slate-500">{votesOf(x.id).join(", ") || "표 없음"}</span>
                  </span>
                  <span className="tnum text-sm text-slate-500">{n}/{total}표</span>
                  {hostKey && (isFinal
                    ? <button className="w-[4.5rem] text-[13px] text-slate-500 underline underline-offset-2" disabled={busy} onClick={() => confirm({ spot: null })}>취소</button>
                    : <button className="w-[4.5rem] rounded-full border border-ink py-1.5 text-[13px] font-semibold" disabled={busy} onClick={() => confirm({ spot: x.id })}>확정</button>)}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {editing && hostKey && mode === "fixed" && (
        <EditPlacesSheet meetingId={meeting.id} hostKey={hostKey} mode="fixed" initial={meeting.places} onClose={() => setEditing(false)} onSaved={onSaved} />
      )}

      {finalSpot && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">{spotConfirmed ? "만날 동네" : `추천 동네 ${view.hotspots.length}곳`}</h3>
          {!spotConfirmed && <p className="mt-1 text-sm text-slate-500">가장 먼 사람의 거리가 짧은 순이에요. 눌러서 가게를 둘러보세요.</p>}
          <div className="mt-3 flex flex-col gap-3">
            {spotConfirmed ? (
              <>
                {spotCard(finalSpot, undefined, false)}
                {others.length > 0 && (
                  <button className="py-1 text-left text-sm font-medium text-slate-500" onClick={() => setShowOthers(!showOthers)}>
                    {showOthers ? "다른 후보 접기" : `다른 후보 ${others.length}곳 보기`}
                  </button>
                )}
                {showOthers && others.map((h) => spotCard(h, undefined, false))}
              </>
            ) : view.hotspots.map((h, i) => spotCard(h, i + 1, false))}
          </div>
        </div>
      )}

      {waiting.length > 0 && (
        <div className="mt-10 flex items-center gap-4 rounded-3xl bg-white p-5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">아직 다 안 한 친구</p>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {noDate.length > 0 && `날짜 ${noDate.join(", ")}`}{noDate.length > 0 && noPlace.length > 0 && "  "}{noPlace.length > 0 && `${placeWord} ${noPlace.join(", ")}`}
            </p>
          </div>
          <button className="shrink-0 rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold" onClick={onShare}>다시 알리기</button>
        </div>
      )}
    </section>
  );
}
