"use client";

import { todayKST } from "@/lib/dates";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, ApiError, clearIdentity, loadHostKey, loadIdentity, rememberMeeting, saveHostKey, type Identity } from "@/lib/client";
import { periodLabel } from "@/lib/logic";
import type { PlaceMode } from "@/lib/types";
import VoteTab from "./VoteTab";
import { getPurpose } from "@/lib/purposes";
import JoinForm from "./JoinForm";
import SharePanel from "./SharePanel";
import DateTab from "./DateTab";
import PlaceTab from "./PlaceTab";
import ResultTab from "./ResultTab";
import { AvatarStack } from "./Avatars";
import Icon from "./Icon";
import { MeetingSkeleton } from "./Skeleton";

type Tab = "time" | "place" | "vote" | "result";
const TAB_INFO: Record<Tab, { label: string; next: string }> = {
  time: { label: "날짜", next: "" },
  place: { label: "출발지", next: "출발지 정하러 가기" },
  vote: { label: "투표", next: "장소 투표하러 가기" },
  result: { label: "결과", next: "결과 보기" },
};
/** 장소 방식에 따라 단계가 달라진다: 정해둔 곳이면 출발지 단계가 없다 */
function tabsFor(mode: PlaceMode): Tab[] {
  return mode === "fixed" ? ["time", "result"] : mode === "vote" ? ["time", "vote", "result"] : ["time", "place", "vote", "result"];
}

export default function MeetingApp({ id, justCreated, hostParam }: { id: string; justCreated: boolean; hostParam?: string }) {
  const [view, setView] = useState<MeetingView | null>(null);
  const [error, setError] = useState("");
  const [me, setMe] = useState<Identity | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("time");
  const [showShare, setShowShare] = useState(justCreated);
  const [toast, setToast] = useState("");
  const [hostVersion, setHostVersion] = useState(0);

  // 방장 링크로 들어오면 열쇠를 확인해서 이 기기에 저장하고, 주소창에서는 지운다
  useEffect(() => {
    if (!hostParam) return;
    window.history.replaceState(null, "", `/m/${id}`);
    api.verifyHost(id, hostParam)
      .then(() => {
        saveHostKey(id, hostParam);
        setHostVersion((v) => v + 1);
        setToast("이 기기에서도 날짜와 동네를 확정할 수 있어요");
      })
      .catch(() => setToast("방장 링크가 맞지 않아요"));
  }, [id, hostParam]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // 들어온 약속은 홈의 "내 약속" 목록에 남긴다
  useEffect(() => {
    if (!view) return;
    const host = !!loadHostKey(id);
    if (me || host) rememberMeeting({ id, title: view.meeting.title, period: periodLabel(view.meeting.dates, todayKST().slice(0, 4)), host });
  }, [view, me, id, hostVersion]);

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
  if (!view || !ready) return <MeetingSkeleton />;

  const { meeting, participants } = view;
  const purpose = getPurpose(meeting.purpose);
  const total = participants.length;
  const TABS = tabsFor(meeting.placeMode ?? "recommend").map((id, i, all) => ({ id, label: TAB_INFO[id].label, next: all[i + 1] ? TAB_INFO[all[i + 1]].next : "" }));
  const counts: Record<Tab, string> = {
    vote: `${participants.filter((p) => p.votes.length > 0).length}/${total}`,
    time: `${participants.filter((p) => p.slots.length > 0).length}/${total}`,
    place: `${participants.filter((p) => p.location).length}/${total}`,
    result: meeting.finalDate && (meeting.placeMode === "fixed" || meeting.finalSpot) ? "확정" : "",
  };
  const stepIndex = TABS.findIndex((t) => t.id === tab);
  const go = (t: Tab) => { setTab(t); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <main className={`flex flex-col ${me ? "pb-28" : ""}`}>
      <nav className="flex h-12 items-center justify-between">
        <Link href="/" className="text-[19px] font-extrabold tracking-[-0.05em]">모여라</Link>
        <button className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[15px] font-semibold text-slate-700 hover:bg-slate-100" onClick={() => setShowShare((v) => !v)}>
          <Icon name={showShare ? "close" : "link"} size={18} />
          {showShare ? "닫기" : "초대하기"}
        </button>
      </nav>

      {toast && (
        <div className="anim-rise fixed inset-x-0 top-4 z-50 flex justify-center px-4" role="status">
          <p className="rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg">{toast}</p>
        </div>
      )}
      {showShare && <div className="mt-3"><SharePanel view={view} onClose={() => setShowShare(false)} /></div>}

      {!me ? (
        <JoinForm meetingId={id} view={view} onJoined={async (identity) => { await refresh(); setMe(identity); setShowShare(false); }} />
      ) : (
        <>
          <header className="pt-6">
            <p className="text-sm font-medium text-slate-500">{periodLabel(meeting.dates, todayKST().slice(0, 4))} {purpose.label}</p>
            <h1 className="title mt-1 text-[30px]">{meeting.title}</h1>
            <div className="mt-4 flex items-center gap-3">
              <AvatarStack names={participants.map((p) => p.name)} size={30} max={6} />
              <p className="text-sm text-slate-600">
                {total}명 참여
                <span className="mx-2 text-slate-300">|</span>
                <b className="font-semibold text-ink">{me.name}</b>
                <button className="ml-1.5 text-slate-400 underline underline-offset-2" onClick={() => { clearIdentity(id); setMe(null); }}>변경</button>
              </p>
            </div>
          </header>

          <nav className="sticky top-0 z-20 -mx-4 mt-6 bg-paper/95 px-4 backdrop-blur" role="tablist" aria-label="단계">
            <div className="grid border-b border-line" style={{ gridTemplateColumns: `repeat(${TABS.length}, minmax(0, 1fr))` }}>
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button key={t.id} role="tab" aria-selected={active} onClick={() => go(t.id)}
                    className={`relative flex items-baseline justify-center gap-1.5 py-3.5 text-[15px] transition ${active ? "font-semibold text-ink" : "text-slate-400"}`}>
                    {t.label}
                    {counts[t.id] && <span className={`tnum text-xs ${active ? "text-indigo-600" : "text-slate-400"}`}>{counts[t.id]}</span>}
                    {active && <span className="absolute inset-x-4 -bottom-px h-[2px] rounded-full bg-ink" />}
                  </button>
                );
              })}
            </div>
          </nav>

          <div key={tab} className="anim-rise pt-6">
            {tab === "time" && <DateTab view={view} me={me} onSaved={refresh} />}
            {tab === "vote" && <VoteTab view={view} me={me} onSaved={refresh} />}
            {tab === "place" && <PlaceTab view={view} me={me} onSaved={refresh} />}
            {tab === "result" && <ResultTab key={hostVersion} view={view} onShare={() => setShowShare(true)} onSaved={refresh} />}
          </div>

          <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-paper via-paper to-paper/0 pt-6">
            <div className="mx-auto flex max-w-xl gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {stepIndex > 0 && (
                <button aria-label="이전 단계" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-ink ring-1 ring-line" onClick={() => go(TABS[stepIndex - 1].id)}>
                  <Icon name="arrowLeft" size={22} />
                </button>
              )}
              {tab !== "result"
                ? <button className="btn-cta" onClick={() => go(TABS[stepIndex + 1].id)}>{TABS[stepIndex].next}</button>
                : <button className="btn-cta bg-white text-ink ring-1 ring-line" onClick={() => setShowShare(true)}>친구 더 초대하기</button>}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
