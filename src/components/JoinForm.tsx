"use client";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, saveIdentity, type Identity } from "@/lib/client";
import { monthLabel } from "@/lib/dates";
import { getPurpose } from "@/lib/purposes";
import { Arrow, Avatar, AvatarStack } from "./Avatars";

export default function JoinForm({ meetingId, view, onJoined }: {
  meetingId: string; view: MeetingView; onJoined: (me: Identity) => void;
}) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const existing = view.participants.find((p) => p.name === name.trim());
  const { meeting, participants } = view;
  const purpose = getPurpose(meeting.purpose);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("이름을 입력해주세요.");
    setBusy(true);
    setError("");
    try {
      const r = await api.join(meetingId, name.trim(), pin);
      const me = { participantId: r.participantId, secret: r.secret, name: name.trim() };
      saveIdentity(meetingId, me);
      onJoined(me);
    } catch (err) {
      setError(err instanceof Error ? err.message : "참여하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-6">
      {/* 초대장 */}
      <div className="rounded-[2rem] bg-indigo-100 px-6 pb-7 pt-8 text-center">
        <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo-700">
          {purpose.emoji} {purpose.label} 초대장
        </span>
        <h1 className="display mt-4 text-[34px] text-ink">{meeting.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{monthLabel(meeting.month)} 중에 다 같이 되는 날을 찾고 있어요</p>
        {participants.length > 0 ? (
          <div className="mt-5 flex flex-col items-center gap-2">
            <AvatarStack names={participants.map((p) => p.name)} size={44} max={6} />
            <p className="text-sm text-slate-700">
              <b>{participants.slice(0, 3).map((p) => p.name).join(", ")}</b>
              {participants.length > 3 ? ` 외 ${participants.length - 3}명이` : "님이"} 기다리고 있어요
            </p>
          </div>
        ) : (
          <p className="mt-5 text-sm text-slate-700">첫 번째로 참여해보세요!</p>
        )}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label htmlFor="name" className="display text-2xl">내 이름은</label>
        <div className="flex items-center gap-3 border-b-2 border-slate-300 pb-2 focus-within:border-indigo-600">
          {name.trim() && <Avatar name={name} size={40} ring={false} />}
          <input id="name" maxLength={20} placeholder="예) 지헌" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname"
            className="w-full bg-transparent py-2 text-2xl outline-none placeholder:text-slate-300" />
        </div>
        {existing && (
          <p className="-mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            이미 참여한 이름이에요. 본인이라면 이어서 수정할 수 있어요{existing.hasPin ? ". 비밀번호를 입력해주세요." : "."}
          </p>
        )}

        {showPin || existing?.hasPin ? (
          <div>
            <label className="label" htmlFor="pin">비밀번호 <span className="font-normal text-slate-500">(숫자 4자리)</span></label>
            <input id="pin" className="input" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="다른 사람이 내 응답을 못 고치게"
              value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
          </div>
        ) : (
          <button type="button" className="w-fit text-sm text-slate-500 underline underline-offset-4" onClick={() => setShowPin(true)}>
            🔒 비밀번호 걸기 (선택)
          </button>
        )}

        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-big mt-2 w-full" disabled={busy}>
          <span>{busy ? "참여 중…" : existing ? "이어서 수정하기" : "참여하고 날짜 고르기"}</span>
          <Arrow />
        </button>
        <p className="text-center text-xs text-slate-500">로그인 없이 이름만으로 참여해요</p>
      </form>
    </section>
  );
}
