"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, ApiError, clearIdentity, loadIdentity, type Identity } from "@/lib/client";
import { monthLabel } from "@/lib/dates";
import { getPurpose } from "@/lib/purposes";
import JoinForm from "./JoinForm";
import SharePanel from "./SharePanel";
import DateTab from "./DateTab";
import PlaceTab from "./PlaceTab";
import ResultTab from "./ResultTab";
import { Arrow, AvatarStack } from "./Avatars";

type Tab = "time" | "place" | "result";
const TABS: { id: Tab; label: string; next: string }[] = [
  { id: "time", label: "날짜", next: "다음: 출발지 정하기" },
  { id: "place", label: "출발지", next: "다음: 결과 보기" },
  { id: "result", label: "결과", next: "" },
];

export default function MeetingApp({ id, justCreated }: { id: string; justCreated: boolean }) {
  const [view, setView] = useState<MeetingView | null>(null);
  const [error, setError] = useState("");
  const [me, setMe] = useState<Identity | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("time");
  const [showShare, setShowShare] = useState(justCreated);

  const refresh = useCallback(async () => {
    try {
      setView(await api.view(id));
      setError("");
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? "모임을 찾을 수 없어요. 링크를 다시 확인해주세요." : "불러오지 못했어요. 잠시 후 다시 시도해주세요.");
    }
  }, [id]);

  useEffect(() => {
    // localStorage는 브라우저에서만 읽을 수 있다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMe(loadIdentity(id));
    setReady(true);
    refresh();
    // 다른 사람의 응답을 보려고 화면이 보일 때 주기적으로 새로 불러온다
    const t = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 10_000);
    const onVis = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [id, refresh]);

  // 공유 패널을 열면 맨 위로 올려서 보이게 한다
  useEffect(() => {
    if (showShare) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [showShare]);

  // 처음 불러올 때, 저장된 신원이 서버에 없으면(모임이 바뀌었거나 삭제됨) 지운다
  const checked = useRef(false);
  useEffect(() => {
    if (!view || checked.current) return;
    checked.current = true;
    if (me && !view.participants.some((p) => p.id === me.participantId)) {
      clearIdentity(id);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMe(null);
    }
  }, [view, me, id]);

  if (error && !view) return <p className="mt-20 text-center text-slate-600">{error}</p>;
  if (!view || !ready) return <p className="mt-20 text-center text-slate-400">불러오는 중…</p>;

  const { meeting, participants } = view;
  const purpose = getPurpose(meeting.purpose);
  const total = participants.length;
  const datedCount = participants.filter((p) => p.slots.length > 0).length;
  const placedCount = participants.filter((p) => p.location).length;
  const myP = me ? participants.find((p) => p.id === me.participantId) : undefined;
  const done: Record<Tab, boolean> = {
    time: !!myP && myP.slots.length > 0,
    place: !!myP?.location,
    result: !!meeting.finalDate && !!meeting.finalSpot,
  };
  const stepIndex = TABS.findIndex((t) => t.id === tab);
  const go = (t: Tab) => { setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const bar = (label: string, n: number) => (
    <div className="flex-1">
      <div className="flex justify-between text-xs"><span className="text-slate-600">{label}</span><span className="font-semibold">{n}/{total}명</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
      </div>
    </div>
  );

  return (
    <main className={`flex flex-col gap-5 ${me ? "pb-24" : ""}`}>
      <nav className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-sm text-white">모</span>
          모여라
        </Link>
        <button className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold" onClick={() => setShowShare((v) => !v)}>
          {showShare ? "닫기" : "🔗 초대하기"}
        </button>
      </nav>

      {showShare && <SharePanel view={view} onClose={() => setShowShare(false)} />}

      {!me ? (
        <JoinForm meetingId={id} view={view} onJoined={async (identity) => { await refresh(); setMe(identity); setShowShare(false); }} />
      ) : (
        <>
          <header className="rounded-[2rem] bg-indigo-100 p-5">
            <p className="text-xs font-semibold text-indigo-700">{purpose.emoji} {purpose.label} · {monthLabel(meeting.month)}</p>
            <h1 className="display mt-1 text-[32px] text-ink">{meeting.title}</h1>
            <div className="mt-4 flex items-center justify-between gap-3">
              <AvatarStack names={participants.map((p) => p.name)} size={34} max={6} />
              <p className="text-xs text-slate-600">
                <b>{me.name}</b>(으)로 참여 중<br />
                <button className="underline" onClick={() => { clearIdentity(id); setMe(null); }}>다른 이름으로</button>
              </p>
            </div>
            <div className="mt-4 flex gap-4 rounded-2xl bg-white/70 p-3">
              {bar("📅 날짜 고름", datedCount)}
              {bar("📍 출발지 정함", placedCount)}
            </div>
          </header>

          <nav className="sticky top-0 z-20 -mx-4 bg-paper/95 px-4 py-2 backdrop-blur" role="tablist" aria-label="진행 단계">
            <ol className="flex items-center">
              {TABS.map((t, i) => {
                const active = tab === t.id;
                return (
                  <li key={t.id} className="flex flex-1 items-center last:flex-none">
                    <button role="tab" aria-selected={active} onClick={() => go(t.id)} className="flex items-center gap-2">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition ${active ? "bg-ink text-white" : done[t.id] ? "bg-indigo-600 text-white" : "bg-white text-slate-500 ring-1 ring-slate-300"}`}>
                        {done[t.id] && !active ? "✓" : i + 1}
                      </span>
                      <span className={`text-sm ${active ? "font-semibold text-ink" : "text-slate-500"}`}>{t.label}</span>
                    </button>
                    {i < TABS.length - 1 && <span className={`mx-2 h-px flex-1 ${i < stepIndex ? "bg-ink" : "bg-slate-300"}`} />}
                  </li>
                );
              })}
            </ol>
          </nav>

          {tab === "time" && <DateTab view={view} me={me} onSaved={refresh} />}
          {tab === "place" && <PlaceTab view={view} me={me} onSaved={refresh} />}
          {tab === "result" && <ResultTab view={view} onShare={() => setShowShare(true)} onSaved={refresh} />}

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-paper/95 backdrop-blur">
            <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
              {stepIndex > 0 && (
                <button className="rounded-full border border-slate-300 bg-white px-4 py-3 text-sm font-semibold" onClick={() => go(TABS[stepIndex - 1].id)}>←</button>
              )}
              {tab !== "result" ? (
                <button className="btn-big flex-1" onClick={() => go(TABS[stepIndex + 1].id)}>
                  <span>{TABS[stepIndex].next}</span><Arrow />
                </button>
              ) : (
                <button className="btn-big flex-1 bg-white text-ink ring-1 ring-slate-300 hover:bg-slate-100" onClick={() => setShowShare(true)}>
                  <span>🔗 친구 더 부르기</span><Arrow dark />
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
