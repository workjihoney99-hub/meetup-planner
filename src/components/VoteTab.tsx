"use client";

import { useEffect, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, loadHostKey, loadMyLocation, type Identity, type MyLocation } from "@/lib/client";
import { directionsUrl } from "@/lib/kakao";
import { AvatarStack } from "./Avatars";
import EditPlacesSheet from "./EditPlacesSheet";
import Icon from "./Icon";

export default function VoteTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const [mine, setMine] = useState<Set<string>>(() => new Set(participants.find((p) => p.id === me.participantId)?.votes ?? []));
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostKey(loadHostKey(meeting.id));
    setMyLoc(loadMyLocation(meeting.id));
  }, [meeting.id]);

  // 내 표는 화면에서 바로 바꾸고, 다른 사람 표는 서버 값으로 센다
  const people = participants.map((p) => (p.id === me.participantId ? { ...p, votes: [...mine] } : p));
  const votersOf = (id: string) => people.filter((p) => p.votes.includes(id)).map((p) => p.name);
  const top = Math.max(0, ...meeting.places.map((x) => votersOf(x.id).length));

  async function toggle(id: string) {
    const next = new Set(mine);
    if (next.has(id)) next.delete(id); else next.add(id);
    setMine(next);
    setStatus("saving");
    try {
      await api.saveVotes(meeting.id, me, [...next]);
      setStatus("idle");
      onSaved();
    } catch {
      setStatus("error");
    }
  }

  const from = myLoc ? { name: "내 출발지", lat: myLoc.lat, lng: myLoc.lng } : null;

  return (
    <section className="flex flex-col">
      <h2 className="title">어디가 좋아요?</h2>
      <p className="subtitle mt-1.5">가고 싶은 곳을 모두 눌러주세요. 여러 곳 골라도 돼요.</p>

      <ul className="mt-5 flex flex-col gap-3">
        {meeting.places.map((x) => {
          const on = mine.has(x.id);
          const voters = votersOf(x.id);
          const lead = voters.length > 0 && voters.length === top;
          return (
            <li key={x.id} className={`card p-0 transition ${on ? "ring-2 ring-ink" : ""}`}>
              <button className="flex w-full items-start gap-4 px-5 pb-3 pt-4 text-left" onClick={() => toggle(x.id)} aria-pressed={on}>
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${on ? "bg-ink text-white" : "ring-2 ring-inset ring-slate-300 text-transparent"}`}>
                  <Icon name="check" size={16} stroke={2.6} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[17px] font-bold tracking-[-0.02em]">{x.name}</span>
                    {lead && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-white">1등</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-slate-500">{[x.category, x.address].filter(Boolean).join(", ")}</span>
                </span>
                <span className="tnum shrink-0 pt-0.5 text-[15px] font-semibold">{voters.length}<span className="text-sm font-normal text-slate-400">/{total}</span></span>
              </button>
              <div className="flex items-center gap-3 border-t border-line px-5 py-3">
                <span className="min-w-0 flex-1">
                  {voters.length > 0
                    ? <span className="flex items-center gap-2"><AvatarStack names={voters} size={22} max={5} ring="ring-white" /><span className="truncate text-[13px] text-slate-500">{voters.join(", ")}</span></span>
                    : <span className="text-[13px] text-slate-400">아직 표가 없어요</span>}
                </span>
                {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-slate-600"><Icon name="external" size={14} />상세</a>}
                <a href={directionsUrl(x, from)} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-slate-600"><Icon name="route" size={14} />길찾기</a>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-center text-[13px] text-slate-500" aria-live="polite">
        {status === "saving" ? "저장 중" : status === "error" ? <span className="text-rose-600">저장하지 못했어요. 다시 눌러주세요.</span> : `${mine.size}곳에 투표했어요`}
      </p>

      {hostKey && (
        <button className="btn-ghost mt-6 self-center" onClick={() => setEditing(true)}>장소 후보 고치기</button>
      )}
      {editing && hostKey && (
        <EditPlacesSheet meetingId={meeting.id} hostKey={hostKey} mode="vote" initial={meeting.places}
          onClose={() => setEditing(false)} onSaved={onSaved} />
      )}
    </section>
  );
}
