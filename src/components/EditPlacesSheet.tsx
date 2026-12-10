"use client";

import { useState } from "react";
import type { CandidatePlace, PlaceMode } from "@/lib/types";
import { api } from "@/lib/client";
import Sheet from "./Sheet";
import PlaceSearch from "./PlaceSearch";

/** 방장이 정해둔 장소나 투표 후보를 고친다 */
export default function EditPlacesSheet({ meetingId, hostKey, mode, initial, onClose, onSaved }: {
  meetingId: string; hostKey: string; mode: PlaceMode; initial: CandidatePlace[];
  onClose: () => void; onSaved: () => void;
}) {
  const [places, setPlaces] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ok = mode === "fixed" ? places.length === 1 : mode === "vote" ? places.length >= 2 : true;

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api.updatePlaces(meetingId, hostKey, mode, places);
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <Sheet title={mode === "fixed" ? "장소 바꾸기" : mode === "recommend" ? "후보 직접 넣기" : "장소 후보 고치기"} onClose={onClose}>
      {mode === "recommend" && <p className="-mt-2 mb-4 text-sm text-slate-500">추천 동네 말고도 가고 싶은 가게가 있으면 후보로 넣어주세요.</p>}
      <div className="max-h-[60vh] overflow-y-auto pb-1">
        <PlaceSearch places={places} onChange={setPlaces} single={mode === "fixed"} />
      </div>
      {mode !== "fixed" && <p className="mt-3 text-[13px] text-slate-500">뺀 후보에 들어간 표는 사라져요.</p>}
      {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
      <button className="btn-cta mt-4" disabled={!ok || busy} onClick={save}>{busy ? "저장 중" : "저장"}</button>
    </Sheet>
  );
}
