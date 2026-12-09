"use client";

import { useEffect, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { bestDates, dateLabel } from "@/lib/logic";
import { api, loadHostKey, loadMyLocation, meetingUrl, type MyLocation } from "@/lib/client";
import { loadKakaoShare } from "@/lib/kakao";
import { getPurpose } from "@/lib/purposes";
import HotspotCard from "./HotspotCard";
import { AvatarStack } from "./Avatars";

export default function ResultTab({ view, onShare, onSaved }: { view: MeetingView; onShare: () => void; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const ranks = bestDates(meeting.dates, participants);
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  // 펼친 지역 (처음에는 1위나 확정 지역)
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

  async function shareResult() {
    const url = meetingUrl(meeting.id);
    const lines = [
      `${dateConfirmed && spotConfirmed ? "✨ 약속 확정!" : "🗳️ 지금까지 결과"} ${meeting.title}`,
      finalDate ? `📅 ${dateLabel(finalDate)}${dateConfirmed ? "" : " (임시 1위)"}` : "📅 날짜 미정",
      finalSpot ? `📍 ${finalSpot.name} · ${finalSpot.anchor} 근처${spotConfirmed ? "" : " (임시 1위)"}` : "📍 장소 미정",
    ];
    const text = lines.join("\n");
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

  function spotCard(h: NonNullable<typeof finalSpot>, label: string, highlight: boolean) {
    const isFinal = meeting.finalSpot === h.name;
    return (
      <HotspotCard key={h.name} purpose={meeting.purpose} spot={h} label={label} myLoc={myLoc} highlight={highlight}
        open={openName === h.name} onToggle={() => setOpenName(openName === h.name ? null : h.name)}>
        {hostKey && (
          <div className="px-3 pb-2">
            {isFinal
              ? <button className="text-xs text-rose-600 underline" disabled={busy} onClick={() => confirm({ spot: null })}>👑 지역 확정 취소</button>
              : <button className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-semibold text-white" disabled={busy} onClick={() => confirm({ spot: h.name })}>👑 이 지역으로 확정</button>}
          </div>
        )}
      </HotspotCard>
    );
  }

  const badge = (ok: boolean) => (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? "bg-indigo-300 text-ink" : "bg-white/15 text-white/80"}`}>
      {ok ? "확정" : "임시 1위"}
    </span>
  );

  const purpose = getPurpose(meeting.purpose);
  const allConfirmed = dateConfirmed && spotConfirmed;

  return (
    <section className="flex flex-col gap-5">
      <div>
        <p className="eyebrow">Step 3</p>
        <h2 className="display text-2xl">{allConfirmed ? "약속이 정해졌어요" : "지금까지 이렇게 모였어요"}</h2>
      </div>
      {/* 초대장 카드 */}
      <div className="relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-indigo-600/40" aria-hidden />
        <div className="relative flex items-center justify-between">
          <p className="text-xs font-semibold tracking-[0.14em] text-indigo-300">{allConfirmed ? "INVITATION" : "지금까지 결과"}</p>
          <span className="text-2xl" aria-hidden>{purpose.emoji}</span>
        </div>
        <p className="relative mt-1 text-sm text-white/70">{meeting.title}</p>

        <div className="relative mt-6 flex flex-col gap-5">
          <div>
            <p className="flex items-center gap-2 text-xs text-white/60">언제 {badge(dateConfirmed)}</p>
            {finalDate ? (
              <>
                <p className="display mt-1 text-[40px]">{dateLabel(finalDate)}</p>
                <p className="mt-1 text-sm text-white/70">{total}명 중 {finalDateNames.length}명 가능</p>
              </>
            ) : <p className="mt-1 text-white/60">아직 날짜를 고른 사람이 없어요</p>}
          </div>
          <div className="h-px bg-white/15" />
          <div>
            <p className="flex items-center gap-2 text-xs text-white/60">어디서 {badge(spotConfirmed)}</p>
            {finalSpot ? (
              <>
                <p className="display mt-1 text-[32px]">{finalSpot.name}</p>
                <p className="mt-1 text-sm text-white/70">{finalSpot.anchor} 근처 · 가장 먼 사람 {finalSpot.maxKm}km</p>
              </>
            ) : <p className="mt-1 text-white/60">출발지를 2명 이상 정하면 추천해드려요</p>}
          </div>
          {finalDateNames.length > 0 && (
            <div className="flex items-center gap-3">
              <AvatarStack names={finalDateNames} size={32} max={6} />
              <p className="text-xs text-white/70">{finalDateNames.join(", ")}</p>
            </div>
          )}
        </div>

        <button className="relative mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#FEE500] py-3.5 text-sm font-semibold text-[#191919]" onClick={shareResult}>
          💬 이 결과 카톡으로 보내기
        </button>
        {!hostKey && !allConfirmed && (
          <p className="relative mt-3 text-center text-xs text-white/50">모임을 만든 사람이 확정하면 여기에 고정돼요</p>
        )}
      </div>
      {msg && <p className="-mt-3 text-center text-xs text-slate-600">{msg}</p>}

      {/* 지역 둘러보기 */}
      {finalSpot && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="eyebrow">Places</p>
            <h2 className="display text-2xl">{spotConfirmed ? "여기서 만나요" : `후보 지역 ${view.hotspots.length}곳`}</h2>
            {!spotConfirmed && <p className="mt-1 text-sm text-slate-500">눌러서 맛집·카페를 둘러보세요. 가장 먼 사람 거리가 짧은 순이에요.</p>}
          </div>
          {spotConfirmed ? (
            <>
              {spotCard(finalSpot, finalSpot.name, true)}
              {others.length > 0 && (
                <button className="text-left text-sm text-indigo-700 underline underline-offset-4" onClick={() => setShowOthers(!showOthers)}>
                  {showOthers ? "다른 후보 지역 숨기기" : `다른 후보 지역도 보기 (${others.length}곳)`}
                </button>
              )}
              {showOthers && others.map((h) => spotCard(h, `후보 · ${h.name}`, false))}
            </>
          ) : view.hotspots.map((h, i) => spotCard(h, `${i + 1}. ${h.name}`, i === 0))}
        </div>
      )}

      {hostKey && (
        <div className="card flex flex-col gap-3 border-indigo-200">
          <h2 className="font-bold">👑 방장 메뉴: 날짜 확정하기</h2>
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
          <p className="text-xs text-slate-500">지역은 위 후보 카드의 &quot;이 지역으로 확정&quot; 버튼으로 정해요.</p>
        </div>
      )}

      {(noDate.length > 0 || noPlace.length > 0) && (
        <div className="card text-sm">
          <h2 className="font-bold">아직 안 한 사람</h2>
          {noDate.length > 0 && <p className="mt-1">날짜: {noDate.join(", ")}</p>}
          {noPlace.length > 0 && <p className="mt-1">출발지: {noPlace.join(", ")}</p>}
          <button className="btn-ghost mt-3 w-full" onClick={onShare}>🔗 다시 알리기</button>
        </div>
      )}
    </section>
  );
}
