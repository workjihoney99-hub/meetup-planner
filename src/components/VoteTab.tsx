"use client";

import { useEffect, useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, loadHostKey, loadMyLocation, type Identity, type MyLocation } from "@/lib/client";
import { directionsUrl } from "@/lib/kakao";
import { voteCandidates, votersOf, type VoteCandidate } from "@/lib/candidates";
import { AvatarStack } from "./Avatars";
import EditPlacesSheet from "./EditPlacesSheet";
import HotspotCard from "./HotspotCard";
import Icon from "./Icon";

export default function VoteTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const { meeting, participants } = view;
  const total = participants.length;
  const [mine, setMine] = useState<Set<string>>(() => new Set(participants.find((p) => p.id === me.participantId)?.votes ?? []));
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [hostKey, setHostKey] = useState<string | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostKey(loadHostKey(meeting.id));
    setMyLoc(loadMyLocation(meeting.id));
  }, [meeting.id]);

  const candidates = voteCandidates(view);
  const override = { participantId: me.participantId, votes: [...mine] };
  const voters = (id: string) => votersOf(view, id, override);
  const top = Math.max(0, ...candidates.map((c) => voters(c.id).length));
  const myVotes = candidates.filter((c) => mine.has(c.id)).length;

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

  /** 투표 버튼 + 누가 골랐나 */
  function voteBar(c: VoteCandidate) {
    const on = mine.has(c.id);
    const names = voters(c.id);
    return (
      <div className="flex items-center gap-3 border-t border-line px-5 py-3">
        <button onClick={() => toggle(c.id)} aria-pressed={on} aria-label={`${c.name} ${on ? "투표 취소" : "투표"}`}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${on ? "bg-ink text-white" : "bg-slate-100 text-slate-700"}`}>
          <Icon name="check" size={15} stroke={2.6} />{on ? "투표함" : "여기 좋아요"}
        </button>
        <span className="min-w-0 flex-1">
          {names.length > 0
            ? <span className="flex items-center gap-2"><AvatarStack names={names} size={22} max={4} ring="ring-white" /><span className="truncate text-[13px] text-slate-500">{names.join(", ")}</span></span>
            : <span className="text-[13px] text-slate-400">아직 표가 없어요</span>}
        </span>
        <span className="tnum shrink-0 text-[15px] font-semibold">{names.length}<span className="text-sm font-normal text-slate-400">/{total}</span></span>
      </div>
    );
  }

  return (
    <section className="flex flex-col">
      <h2 className="title">어디서 만날까요?</h2>
      <p className="subtitle mt-1.5">
        {meeting.placeMode === "recommend" ? "모두의 출발지로 추천한 동네예요. 가고 싶은 곳에 모두 투표해주세요." : "가고 싶은 곳에 모두 투표해주세요. 여러 곳 골라도 돼요."}
      </p>

      {candidates.length === 0 ? (
        <div className="card mt-5 text-center">
          <p className="font-semibold">아직 후보가 없어요</p>
          <p className="mt-1 text-sm text-slate-500">출발지를 두 명 이상 정하면 모두가 오기 편한 동네가 후보로 올라와요.</p>
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {candidates.map((c, i) => {
            const lead = voters(c.id).length > 0 && voters(c.id).length === top;
            if (c.spot) {
              return (
                <li key={c.id}>
                  <HotspotCard purpose={meeting.purpose} spot={c.spot} rank={i + 1} myLoc={myLoc} highlight={lead}
                    open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)}>
                    {voteBar(c)}
                  </HotspotCard>
                </li>
              );
            }
            const x = c.place!;
            return (
              <li key={c.id} className={`card p-0 ${lead ? "ring-2 ring-accent" : ""}`}>
                <div className="flex items-start gap-4 px-5 py-4">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-bold tracking-[-0.02em]">{x.name}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-slate-500">{[x.category, x.address].filter(Boolean).join(", ")}</span>
                    <span className="mt-2 flex gap-4 text-[13px] font-medium text-slate-600">
                      {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Icon name="external" size={14} />상세</a>}
                      <a href={directionsUrl(x, from)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Icon name="route" size={14} />길찾기</a>
                    </span>
                  </span>
                  {lead && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-white">1등</span>}
                </div>
                {voteBar(c)}
              </li>
            );
          })}
        </ul>
      )}
      {candidates.length > 0 && (
        <p className="mt-3 text-center text-[13px] text-slate-500" aria-live="polite">
          {status === "saving" ? "저장 중" : status === "error" ? <span className="text-rose-600">저장하지 못했어요. 다시 눌러주세요.</span> : `${myVotes}곳에 투표했어요`}
        </p>
      )}

      {hostKey && (
        <button className="btn-ghost mt-6 self-center" onClick={() => setEditing(true)}>
          {meeting.placeMode === "recommend" ? "가게를 후보로 직접 넣기" : "장소 후보 고치기"}
        </button>
      )}
      {editing && hostKey && (
        <EditPlacesSheet meetingId={meeting.id} hostKey={hostKey} mode={meeting.placeMode} initial={meeting.places}
          onClose={() => setEditing(false)} onSaved={onSaved} />
      )}
    </section>
  );
}
