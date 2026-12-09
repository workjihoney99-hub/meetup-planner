"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, ApiError, clearIdentity, loadIdentity, type Identity } from "@/lib/client";
import { dateLabel, minuteToLabel } from "@/lib/logic";
import JoinForm from "./JoinForm";
import SharePanel from "./SharePanel";
import TimeTab from "./TimeTab";
import PlaceTab from "./PlaceTab";
import ResultTab from "./ResultTab";

type Tab = "time" | "place" | "result";
const TABS: { id: Tab; label: string }[] = [
  { id: "time", label: "🕒 시간" },
  { id: "place", label: "📍 장소" },
  { id: "result", label: "✨ 결과" },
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

  const { meeting } = view;
  const first = meeting.dates[0], last = meeting.dates.at(-1)!;

  return (
    <main className="flex flex-col gap-4">
      <header className="flex items-start justify-between gap-2">
        <div>
          <Link href="/" className="text-xs text-indigo-600">모여라</Link>
          <h1 className="text-xl font-bold">{meeting.title}</h1>
          <p className="text-sm text-slate-500">
            {first === last ? dateLabel(first) : `${dateLabel(first)} ~ ${dateLabel(last)}`} · {minuteToLabel(meeting.startMinute)}~{minuteToLabel(meeting.endMinute)} · {view.participants.length}명 참여
          </p>
        </div>
        <button className="btn-ghost shrink-0 px-3 py-2" onClick={() => setShowShare((v) => !v)}>공유</button>
      </header>

      {showShare && <SharePanel view={view} onClose={() => setShowShare(false)} />}

      {!me ? (
        <JoinForm meetingId={id} view={view} onJoined={async (identity) => { await refresh(); setMe(identity); setShowShare(false); }} />
      ) : (
        <>
          <nav className="sticky top-0 z-20 -mx-4 flex gap-1 bg-slate-50/95 px-4 py-2 backdrop-blur" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`flex-1 rounded-xl py-2 text-sm font-semibold ${tab === t.id ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>
                {t.label}
              </button>
            ))}
          </nav>
          <p className="-mt-2 text-right text-xs text-slate-500">
            <b>{me.name}</b>(으)로 참여 중 ·{" "}
            <button className="underline" onClick={() => { clearIdentity(id); setMe(null); }}>다른 이름으로</button>
          </p>
          {tab === "time" && <TimeTab view={view} me={me} onSaved={refresh} />}
          {tab === "place" && <PlaceTab view={view} me={me} onSaved={refresh} />}
          {tab === "result" && <ResultTab view={view} onShare={() => setShowShare(true)} />}
        </>
      )}
    </main>
  );
}
