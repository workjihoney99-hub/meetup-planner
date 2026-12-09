"use client";

import { useState } from "react";
import type { MeetingView } from "@/lib/types";
import { api, saveIdentity, type Identity } from "@/lib/client";

export default function JoinForm({ meetingId, view, onJoined }: {
  meetingId: string; view: MeetingView; onJoined: (me: Identity) => void;
}) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const existing = view.participants.find((p) => p.name === name.trim());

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
    <form onSubmit={submit} className="card flex flex-col gap-3">
      <h2 className="text-lg font-bold">이름만 입력하면 참여할 수 있어요</h2>
      <div>
        <label className="label" htmlFor="name">이름</label>
        <input id="name" className="input" maxLength={20} placeholder="예) 지헌" value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
        {existing && (
          <p className="mt-1 text-xs text-amber-700">
            이미 참여한 이름이에요. 본인이라면 이어서 수정할 수 있어요{existing.hasPin ? " (비밀번호 필요)" : ""}.
          </p>
        )}
      </div>
      <div>
        <label className="label" htmlFor="pin">비밀번호 <span className="font-normal text-slate-500">(선택, 숫자 4자리)</span></label>
        <input id="pin" className="input" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="다른 사람이 내 응답을 못 고치게"
          value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
      </div>
      {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? "참여 중…" : existing ? "이어서 수정하기" : "참여하기"}</button>
      {view.participants.length > 0 && (
        <p className="text-xs text-slate-500">참여한 사람: {view.participants.map((p) => p.name).join(", ")}</p>
      )}
    </form>
  );
}
