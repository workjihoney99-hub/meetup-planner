"use client";

import { useEffect, useState } from "react";
import type { CandidatePlace, MeetingView } from "@/lib/types";
import { bestDates } from "@/lib/logic";
import { dayLabel, weekdayLong } from "@/lib/dates";
import { api, loadHostKey, loadMyLocation, meetingUrl, type MyLocation } from "@/lib/client";
import { directionsUrl, loadKakaoShare } from "@/lib/kakao";
import { voteCandidates, votersOf } from "@/lib/candidates";
import HotspotCard from "./HotspotCard";
import EditPlacesSheet from "./EditPlacesSheet";
import { AvatarStack } from "./Avatars";
import Icon from "./Icon";

export default function ResultTab({ view, onShare, onSaved }: { view: MeetingView; onShare: () => void; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const mode = meeting.placeMode ?? "recommend";
  const ranks = bestDates(meeting.dates, participants);
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [spotOpen, setSpotOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostKey(loadHostKey(meeting.id));
    setMyLoc(loadMyLocation(meeting.id));
  }, [meeting.id]);

  // 날짜: 확정 전에는 가장 많이 되는 날을 임시로 보여준다
  const dateConfirmed = !!meeting.finalDate;
  const finalDate = meeting.finalDate ?? ranks[0]?.date ?? null;
  const finalDateNames = finalDate ? participants.filter((p) => p.slots.includes(finalDate)).map((p) => p.name) : [];

  // 장소: 정해둔 곳이면 그대로, 아니면 투표 후보 중 확정된 곳 → 표 1등 → 추천 1위
  const candidates = mode === "fixed" ? [] : voteCandidates(view);
  const votes = (id: string) => votersOf(view, id);
  const ranked = [...candidates].sort((a, b) => votes(b.id).length - votes(a.id).length);
  const confirmedC = candidates.find((c) => c.finalKey === meeting.finalSpot) ?? null;
  const leadC = confirmedC ?? (ranked[0] && votes(ranked[0].id).length > 0 ? ranked[0] : candidates[0] ?? null);
  const fixedPlace = mode === "fixed" ? meeting.places[0] ?? null : null;
  const spotConfirmed = mode === "fixed" ? !!fixedPlace : !!confirmedC;
  const allConfirmed = dateConfirmed && spotConfirmed;
  const placeName = fixedPlace?.name ?? leadC?.name ?? null;
  const placeSub = fixedPlace ? fixedPlace.address || fixedPlace.category
    : !leadC ? ""
    : confirmedC ? (leadC.spot ? `${leadC.spot.anchor} 근처` : leadC.place?.address ?? "")
    : votes(leadC.id).length > 0 ? `${votes(leadC.id).length}명이 골랐어요`
    : "추천 1위, 아직 투표 전이에요";

  const noDate = participants.filter((p) => p.slots.length === 0).map((p) => p.name);
  const noLoc = mode === "recommend" ? participants.filter((p) => !p.location).map((p) => p.name) : [];
  const noVote = mode !== "fixed" && candidates.length > 0 ? participants.filter((p) => !p.votes.some((v) => candidates.some((c) => c.id === v))).map((p) => p.name) : [];
  const waitingLines = [
    noDate.length > 0 && `날짜 ${noDate.join(", ")}`,
    noLoc.length > 0 && `출발지 ${noLoc.join(", ")}`,
    noVote.length > 0 && `장소 투표 ${noVote.join(", ")}`,
  ].filter(Boolean) as string[];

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
      placeName ? `장소: ${placeName}` : "장소: 아직",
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

  const status = (ok: boolean) => (
    <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${ok ? "bg-white text-ink" : "bg-white/10 text-white/70"}`}>
      {ok ? "확정" : "투표 중"}
    </span>
  );

  const from = myLoc ? { name: "내 출발지", lat: myLoc.lat, lng: myLoc.lng } : null;
  function placeCard(x: CandidatePlace, footer?: React.ReactNode) {
    return (
      <div className="card">
        <p className="text-[17px] font-bold">{x.name}</p>
        <p className="mt-0.5 text-[13px] text-slate-500">{[x.category, x.address].filter(Boolean).join(", ")}</p>
        <div className="mt-4 flex gap-2">
          {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-sm font-semibold"><Icon name="external" size={16} />상세 보기</a>}
          <a href={directionsUrl(x, from)} target="_blank" rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-3 text-sm font-semibold"><Icon name="route" size={16} />길찾기</a>
        </div>
        {footer}
      </div>
    );
  }

  return (
    <section className="flex flex-col">
      <h2 className="title">{allConfirmed ? "약속이 정해졌어요" : mode === "fixed" ? "지금은 이 날이 1등이에요" : "지금까지 1등은 여기예요"}</h2>
      <p className="subtitle mt-1.5">
        {allConfirmed ? "아래 버튼으로 단톡방에 알려주세요."
          : hostKey ? (mode === "fixed" ? "마음에 들면 아래에서 날짜를 확정해주세요." : "마음에 들면 아래에서 날짜와 장소를 확정해주세요.")
          : "모임을 만든 사람이 확정하면 고정돼요."}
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
          {placeName ? (
            <>
              <p className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.04em]">{placeName}</p>
              {placeSub && <p className="mt-1 text-[15px] text-white/70">{placeSub}</p>}
            </>
          ) : <p className="mt-2 text-[17px] text-white/60">출발지를 두 명 이상 정하면 추천 동네가 나와요</p>}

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

      {mode !== "fixed" && candidates.length > 0 && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">장소 투표 결과</h3>
          {hostKey && <p className="mt-1 text-sm text-slate-500">한 곳을 골라 확정해주세요.</p>}
          <ul className="mt-3 divide-y divide-line">
            {ranked.map((c) => {
              const names = votes(c.id);
              const isFinal = confirmedC?.id === c.id;
              return (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}{isFinal && <span className="ml-1.5 text-[13px] font-medium text-indigo-600">확정</span>}</span>
                    <span className="block truncate text-[13px] text-slate-500">{names.join(", ") || "표 없음"}</span>
                  </span>
                  <span className="tnum text-sm text-slate-500">{names.length}/{total}표</span>
                  {hostKey && (isFinal
                    ? <button className="w-[4.5rem] text-[13px] text-slate-500 underline underline-offset-2" disabled={busy} onClick={() => confirm({ spot: null })}>취소</button>
                    : <button className="w-[4.5rem] rounded-full border border-ink py-1.5 text-[13px] font-semibold" disabled={busy} onClick={() => confirm({ spot: c.finalKey })}>확정</button>)}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 정해진 곳 자세히: 정해둔 장소, 확정된 가게, 확정된 동네(주변 가게 둘러보기) */}
      {(fixedPlace || confirmedC) && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">{confirmedC?.spot ? "만날 동네" : "만날 장소"}</h3>
          <div className="mt-3">
            {fixedPlace && placeCard(fixedPlace, hostKey && <button className="mt-3 text-[13px] text-slate-500 underline underline-offset-2" onClick={() => setEditing(true)}>장소 바꾸기</button>)}
            {confirmedC?.place && placeCard(confirmedC.place)}
            {confirmedC?.spot && (
              <HotspotCard purpose={meeting.purpose} spot={confirmedC.spot} myLoc={myLoc} open={spotOpen} onToggle={() => setSpotOpen(!spotOpen)} />
            )}
          </div>
        </div>
      )}

      {editing && hostKey && fixedPlace && (
        <EditPlacesSheet meetingId={meeting.id} hostKey={hostKey} mode="fixed" initial={meeting.places} onClose={() => setEditing(false)} onSaved={onSaved} />
      )}

      {waitingLines.length > 0 && (
        <div className="mt-10 flex items-center gap-4 rounded-3xl bg-white p-5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">아직 다 안 한 친구</p>
            {waitingLines.map((l) => <p key={l} className="mt-0.5 truncate text-sm text-slate-500">{l}</p>)}
          </div>
          <button className="shrink-0 rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold" onClick={onShare}>다시 알리기</button>
        </div>
      )}
    </section>
  );
}
