"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MeetingView, SlotKey } from "@/lib/types";
import { api, type Identity } from "@/lib/client";
import { countByDate, dateLabel } from "@/lib/logic";
import { monthLabel, todayKST, weekday } from "@/lib/dates";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

export default function DateTab({ view, me, onSaved }: { view: MeetingView; me: Identity; onSaved: () => void }) {
  const { meeting, participants } = view;
  const [mode, setMode] = useState<"mine" | "all">("mine");
  const [mine, setMine] = useState<Set<SlotKey>>(() => new Set(participants.find((p) => p.id === me.participantId)?.slots ?? []));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [picked, setPicked] = useState<string | null>(null);
  const [today, setToday] = useState<string | null>(null);
  const latest = useRef(mine);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(todayKST());
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, []);

  const people = useMemo(
    () => participants.map((p) => (p.id === me.participantId ? { ...p, slots: [...mine] } : p)),
    [participants, me.participantId, mine],
  );
  const counts = useMemo(() => countByDate(people), [people]);
  const total = participants.length;
  const selectable = (d: string) => !today || d >= today;

  function commit(next: Set<SlotKey>) {
    latest.current = next;
    setMine(next);
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await api.saveSlots(meeting.id, me, [...latest.current]);
        setStatus("saved");
        onSaved();
      } catch {
        setStatus("error");
      }
    }, 500);
  }

  function toggleDate(d: string) {
    // 내 날짜 고르기에서는 누르면 선택만 바뀐다 (누가 골랐는지는 아래 목록에 항상 보임)
    if (mode === "all") return setPicked(d);
    if (!selectable(d)) return;
    const next = new Set(latest.current);
    if (next.has(d)) next.delete(d); else next.add(d);
    commit(next);
  }

  /** 요일 머리를 누르면 그 요일 전체를 선택/해제 */
  function toggleWeekday(w: number) {
    if (mode === "all") return;
    const days = meeting.dates.filter((d) => weekday(d) === w && selectable(d));
    if (days.length === 0) return;
    const allOn = days.every((d) => latest.current.has(d));
    const next = new Set(latest.current);
    for (const d of days) if (allOn) next.delete(d); else next.add(d);
    commit(next);
  }

  const lead = weekday(meeting.dates[0]);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...meeting.dates];

  function cell(d: string) {
    const past = !selectable(d);
    const day = Number(d.slice(8));
    if (mode === "mine") {
      const on = mine.has(d);
      const c = counts.get(d) ?? 0;
      return {
        className: on ? "bg-indigo-600 text-white font-semibold" : past ? "text-slate-300" : "bg-slate-100 hover:bg-indigo-100",
        body: (
          <span className="flex flex-col leading-tight">
            <span>{day}</span>
            {c > 0 && <span className={`text-[10px] ${on ? "text-indigo-100" : "text-slate-500"}`}>{c}명</span>}
          </span>
        ),
      };
    }
    const c = counts.get(d) ?? 0;
    const all = total > 1 && c === total;
    return {
      className: `${all ? "bg-emerald-500 text-white font-bold ring-2 ring-emerald-700" : c === 0 ? (past ? "text-slate-300" : "bg-slate-50") : "text-slate-900"} ${picked === d ? "outline outline-2 outline-amber-500" : ""}`,
      style: !all && c > 0 ? { backgroundColor: `rgba(70, 112, 91, ${0.15 + 0.6 * (c / Math.max(total, 1))})` } : undefined,
      body: (
        <span className="flex flex-col leading-tight">
          <span>{day}</span>
          {c > 0 && <span className="text-[10px]">{c}명</span>}
        </span>
      ),
    };
  }

  // 누군가 고른 날짜 전체, 날짜순
  const byDate = meeting.dates
    .map((date) => ({ date, names: people.filter((p) => p.slots.includes(date)).map((p) => p.name) }))
    .filter((r) => r.names.length > 0)
    .map((r) => ({ ...r, count: r.names.length }));

  const pickedNames = picked
    ? { yes: people.filter((p) => p.slots.includes(picked)).map((p) => p.name), no: people.filter((p) => !p.slots.includes(picked)).map((p) => p.name) }
    : null;

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="eyebrow">Step 1</p>
        <h2 className="display text-2xl">언제 시간 돼요?</h2>
      </div>
      <div className="flex rounded-full bg-slate-200 p-1 text-sm font-semibold">
        {(["mine", "all"] as const).map((m) => (
          <button key={m} onClick={() => { setMode(m); setPicked(null); }}
            className={`flex-1 rounded-full py-2 ${mode === m ? "bg-white shadow-sm" : "text-slate-600"}`}>
            {m === "mine" ? "내 날짜 고르기" : `모두의 날짜 (${total}명)`}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {mode === "mine"
          ? "되는 날짜를 누르세요. 요일(예: 토)을 누르면 그 요일이 한 번에 선택돼요. 누가 골랐는지는 아래에 보여요."
          : "진할수록 많이 되는 날이에요. 초록색은 모두 되는 날! 날짜를 누르면 누가 되는지 보여요."}
      </p>

      <div className="card select-none">
        <p className="mb-2 text-center font-semibold">{monthLabel(meeting.month)}</p>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {WEEK.map((w, i) => (
            <button key={w} type="button" onClick={() => toggleWeekday(i)} disabled={mode === "all"}
              className={`rounded-md py-1 font-semibold ${i === 0 ? "text-rose-500" : i === 6 ? "text-sky-600" : "text-slate-500"} ${mode === "mine" ? "hover:bg-slate-100" : ""}`}
              aria-label={`${w}요일 전체 선택`}>
              {w}
            </button>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={`e${i}`} />;
            const c = cell(d);
            return (
              <button key={d} type="button" onClick={() => toggleDate(d)} style={c.style}
                disabled={mode === "mine" && !selectable(d)} aria-pressed={mode === "mine" ? mine.has(d) : undefined}
                aria-label={dateLabel(d)}
                className={`flex aspect-square items-center justify-center rounded-lg text-sm transition ${c.className}`}>
                {c.body}
              </button>
            );
          })}
        </div>
      </div>

      {mode === "mine" && (
        <p className="text-right text-xs text-slate-500" aria-live="polite">
          {status === "saving" ? "저장 중…" : status === "saved" ? "저장됨 ✓" : status === "error" ? "저장하지 못했어요. 다시 눌러주세요." : `${mine.size}일 선택됨`}
        </p>
      )}
      {mode === "all" && pickedNames && (
        <div className="card text-sm">
          <p className="font-semibold">{dateLabel(picked!)}</p>
          <p className="mt-1 text-emerald-700">가능 ({pickedNames.yes.length}): {pickedNames.yes.join(", ") || "-"}</p>
          <p className="text-slate-500">안 됨 ({pickedNames.no.length}): {pickedNames.no.join(", ") || "-"}</p>
        </div>
      )}

      {byDate.length > 0 && (
        <div className="card text-sm">
          <h3 className="mb-2 font-bold">날짜별로 누가 골랐나</h3>
          <ul className="flex flex-col gap-1.5">
            {byDate.map((r) => (
              <li key={r.date} className={`rounded-lg px-3 py-2 ${mine.has(r.date) ? "bg-indigo-50 ring-1 ring-indigo-200" : "bg-slate-50"}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{dateLabel(r.date)}{mine.has(r.date) && <span className="ml-1 text-xs font-normal text-indigo-600">내가 고름</span>}</span>
                  <span className={`shrink-0 text-xs font-bold ${total > 1 && r.count === total ? "text-emerald-700" : "text-slate-600"}`}>{total}명 중 {r.count}명</span>
                </div>
                <p className="text-xs text-slate-600">{r.names.join(", ")}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
