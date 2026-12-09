"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MeetingView, SlotKey } from "@/lib/types";
import { api, type Identity } from "@/lib/client";
import { countBySlot, dateLabel, minuteToLabel, slotKey, slotMinutesOfDay } from "@/lib/logic";

const PAGE = 5;

export default function TimeTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const { meeting, participants } = view;
  const [mode, setMode] = useState<"mine" | "all">("mine");
  const [page, setPage] = useState(0);
  const [mine, setMine] = useState<Set<SlotKey>>(() => new Set(participants.find((p) => p.id === me.participantId)?.slots ?? []));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [picked, setPicked] = useState<SlotKey | null>(null);
  const drag = useRef<{ paint: boolean } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(mine);

  const minutes = slotMinutesOfDay(meeting.startMinute, meeting.endMinute, meeting.slotMinutes);
  const pages = Math.ceil(meeting.dates.length / PAGE);
  const dates = meeting.dates.slice(page * PAGE, page * PAGE + PAGE);

  // "모두의 시간"은 내 화면의 최신 선택을 반영해서 센다
  const people = useMemo(
    () => participants.map((p) => (p.id === me.participantId ? { ...p, slots: [...mine] } : p)),
    [participants, me.participantId, mine],
  );
  const counts = useMemo(() => countBySlot(people), [people]);
  const total = participants.length;

  function scheduleSave(next: Set<SlotKey>) {
    latest.current = next;
    setStatus("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await api.saveSlots(meeting.id, me, [...latest.current]);
        setStatus("saved");
        onSaved();
      } catch {
        setStatus("error");
      }
    }, 600);
  }
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  function apply(slot: SlotKey, paint: boolean) {
    const prev = latest.current;
    if (prev.has(slot) === paint) return;
    const next = new Set(prev);
    if (paint) next.add(slot); else next.delete(slot);
    setMine(next);
    scheduleSave(next);
  }

  const slotAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-slot]")?.dataset.slot ?? null;

  function onPointerDown(e: React.PointerEvent) {
    const slot = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]")?.dataset.slot;
    if (!slot) return;
    if (mode === "all") { setPicked(slot); return; }
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const paint = !latest.current.has(slot);
    drag.current = { paint };
    apply(slot, paint);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const slot = slotAt(e.clientX, e.clientY);
    if (slot) apply(slot, drag.current.paint);
  }
  const endDrag = () => { drag.current = null; };

  function cellStyle(slot: SlotKey): { className: string; style?: React.CSSProperties } {
    if (mode === "mine") {
      return { className: mine.has(slot) ? "bg-indigo-500" : "bg-white hover:bg-indigo-50" };
    }
    const c = counts.get(slot) ?? 0;
    if (c === 0) return { className: "bg-white" };
    if (total > 1 && c === total) return { className: "bg-emerald-500 ring-2 ring-inset ring-emerald-700" };
    return { className: "", style: { backgroundColor: `rgba(79, 70, 229, ${0.15 + 0.7 * (c / Math.max(total, 1))})` } };
  }

  const pickedNames = picked
    ? { yes: people.filter((p) => p.slots.includes(picked)).map((p) => p.name), no: people.filter((p) => !p.slots.includes(picked)).map((p) => p.name) }
    : null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(["mine", "all"] as const).map((m) => (
          <button key={m} onClick={() => { setMode(m); setPicked(null); }}
            className={`flex-1 rounded-lg py-2 ${mode === m ? "bg-white shadow" : "text-slate-600"}`}>
            {m === "mine" ? "내 시간 고르기" : `모두의 시간 (${total}명)`}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {mode === "mine" ? "되는 칸을 누르거나 드래그하세요. 자동으로 저장돼요." : "진할수록 많이 되는 시간이에요. 초록색은 모두 되는 시간! 칸을 누르면 누가 되는지 보여요."}
      </p>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <button className="btn-ghost px-3 py-1" disabled={page === 0} onClick={() => setPage(page - 1)}>‹ 이전</button>
          <span className="text-slate-500">{page + 1} / {pages}</span>
          <button className="btn-ghost px-3 py-1" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>다음 ›</button>
        </div>
      )}

      <div
        className={`card select-none overflow-hidden p-2 ${mode === "mine" ? "no-touch-scroll" : ""}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
      >
        <div className="grid" style={{ gridTemplateColumns: `3rem repeat(${dates.length}, minmax(0, 1fr))` }}>
          <div />
          {dates.map((d) => <div key={d} className="pb-1 text-center text-xs font-semibold text-slate-600">{dateLabel(d)}</div>)}
          {minutes.map((m) => (
            <div key={m} className="contents">
              <div className="pr-1 text-right text-[11px] leading-8 text-slate-400">{m % 60 === 0 ? minuteToLabel(m) : ""}</div>
              {dates.map((d) => {
                const key = slotKey(d, m);
                const s = cellStyle(key);
                return (
                  <div key={key} data-slot={key} style={s.style}
                    className={`h-8 border-b border-l border-slate-200 ${m % 60 === 0 ? "border-t-slate-300" : ""} ${s.className} ${picked === key ? "outline outline-2 outline-amber-500" : ""}`}
                    aria-label={`${dateLabel(d)} ${minuteToLabel(m)}`} />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {mode === "mine" && (
        <p className="text-right text-xs text-slate-500" aria-live="polite">
          {status === "saving" ? "저장 중…" : status === "saved" ? "저장됨 ✓" : status === "error" ? "저장하지 못했어요. 다시 눌러주세요." : `${mine.size}칸 선택됨`}
        </p>
      )}
      {mode === "all" && pickedNames && (
        <div className="card text-sm">
          <p className="font-semibold">{dateLabel(picked!.slice(0, 10))} {picked!.slice(11)}</p>
          <p className="mt-1 text-emerald-700">가능 ({pickedNames.yes.length}): {pickedNames.yes.join(", ") || "-"}</p>
          <p className="text-slate-500">안 됨 ({pickedNames.no.length}): {pickedNames.no.join(", ") || "-"}</p>
        </div>
      )}
    </section>
  );
}
