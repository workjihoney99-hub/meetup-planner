"use client";

import { todayKST } from "@/lib/dates";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, saveIdentity, type Identity } from "@/lib/client";
import { josa } from "@/lib/dates";
import { periodLabel } from "@/lib/logic";
import { getPurpose } from "@/lib/purposes";
import { Avatar, AvatarStack } from "./Avatars";
import Icon from "./Icon";
import { TopProgress } from "./Skeleton";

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
  const names = participants.map((p) => p.name);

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
    <section className="flex flex-col pt-8">
      {busy && <TopProgress />}
      <p className="text-sm font-medium text-slate-500">{periodLabel(meeting.dates, todayKST().slice(0, 4))} {purpose.label}에 초대받았어요</p>
      <h1 className="title mt-2 text-[34px]">{meeting.title}</h1>
      <div className="mt-5 flex items-center gap-3">
        {names.length > 0 ? (
          <>
            <AvatarStack names={names} size={34} max={5} />
            <p className="text-[15px] text-slate-600">
              {josa(names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}명`, "이가")} 기다리고 있어요
            </p>
          </>
        ) : (
          <p className="text-[15px] text-slate-600">아직 아무도 없어요. 처음으로 들어가 보세요.</p>
        )}
      </div>

      <form onSubmit={submit} className="card mt-8 flex flex-col p-6">
        <label htmlFor="name" className="text-[15px] font-semibold">이름</label>
        <div className="mt-2 flex items-center gap-3 border-b-2 border-slate-200 pb-1 transition focus-within:border-ink">
          <input id="name" maxLength={20} placeholder="친구들이 알아볼 이름" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname"
            className="w-full bg-transparent py-2 text-[22px] font-semibold outline-none placeholder:font-normal placeholder:text-slate-300" />
          {name.trim() && <Avatar name={name} size={34} ring="ring-white" />}
        </div>
        {existing && (
          <p className="mt-3 text-sm leading-relaxed text-amber-700">
            이미 참여한 이름이에요. 본인이라면 이어서 고칠 수 있어요{existing.hasPin ? ". 비밀번호를 입력해주세요." : "."}
          </p>
        )}

        {showPin || existing?.hasPin ? (
          <div className="mt-5">
            <label className="label" htmlFor="pin">비밀번호 4자리</label>
            <input id="pin" className="input tnum tracking-[0.3em]" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="····"
              value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            <p className="mt-1.5 text-[13px] text-slate-500">다른 사람이 내 응답을 고칠 수 없게 돼요.</p>
          </div>
        ) : (
          <button type="button" className="mt-4 flex w-fit items-center gap-1.5 text-sm text-slate-500" onClick={() => setShowPin(true)}>
            <Icon name="lock" size={15} /> 비밀번호 걸기
          </button>
        )}

        {error && <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-cta mt-6" disabled={busy}>{busy ? "들어가는 중" : existing ? "이어서 고치기" : "참여하기"}</button>
      </form>
    </section>
  );
}
