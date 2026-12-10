"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MeetingView, SlotKey } from "@/lib/types";
import { api, type Identity } from "@/lib/client";
import { countByDate, dateLabel, monthDates, monthsOf, periodLabel } from "@/lib/logic";
import { dayLabel, todayKST, weekday, weekdayLong } from "@/lib/dates";
import { AvatarStack } from "./Avatars";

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

  // 기간이 여러 달에 걸치면 달마다 따로 그린다. 기간 밖 날짜는 흐리게만 보여준다
  const inPeriod = new Set(meeting.dates);
  const months = monthsOf(meeting.dates).map((m) => {
    const ds = monthDates(m);
    const all = [...Array(weekday(ds[0])).fill(null), ...ds] as (string | null)[];
    // 기간 날짜가 하나도 없는 주(줄)는 빼서 달력을 짧게 만든다
    const rows: (string | null)[][] = [];
    for (let i = 0; i < all.length; i += 7) rows.push(all.slice(i, i + 7));
    return { m, cells: rows.filter((r) => r.some((d) => d && inPeriod.has(d))).flat() };
  });

  const best = Math.max(0, ...counts.values());

  function cell(d: string) {
    const past = !selectable(d);
    const c = counts.get(d) ?? 0;
    if (mode === "mine") {
      const on = mine.has(d);
      return {
        className: on ? "bg-indigo-600 text-white font-semibold" : past ? "text-slate-300" : "bg-slate-100 text-ink hover:bg-indigo-100",
        dots: Math.min(c - (on ? 1 : 0), 4),
        dotClass: on ? "bg-white/70" : "bg-indigo-500",
      };
    }
    const all = total > 1 && c === total;
    return {
      className: `${all ? "bg-accent text-white font-bold" : c === 0 ? (past ? "text-slate-300" : "text-slate-500") : c / total > 0.5 ? "text-white font-semibold" : "text-ink"} ${picked === d ? "ring-2 ring-ink ring-offset-2 ring-offset-white" : ""}`,
      style: !all && c > 0 ? { backgroundColor: `rgba(43, 90, 66, ${0.12 + 0.78 * (c / Math.max(total, 1))})` } : undefined,
      dots: 0,
      dotClass: "",
    };
  }

  // 누군가 고른 날짜 전체, 많이 되는 순 → 날짜순
  const byDate = meeting.dates
    .map((date) => ({ date, names: people.filter((p) => p.slots.includes(date)).map((p) => p.name) }))
    .filter((r) => r.names.length > 0)
    .map((r) => ({ ...r, count: r.names.length }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date));

  const pickedNames = picked
    ? { yes: people.filter((p) => p.slots.includes(picked)).map((p) => p.name), no: people.filter((p) => !p.slots.includes(picked)).map((p) => p.name) }
    : null;

  return (
    <section className="flex flex-col">
      <h2 className="title">{mode === "mine" ? "언제 시간 돼요?" : "다 같이 되는 날"}</h2>
      <p className="subtitle mt-1.5">
        {mode === "mine"
          ? "되는 날을 모두 눌러주세요. 요일을 누르면 그 요일이 한꺼번에 골라져요."
          : "진할수록 많이 되는 날이에요. 날짜를 누르면 누가 되는지 보여요."}
      </p>

      <div className="mt-5 inline-flex w-fit rounded-full bg-slate-200/70 p-1 text-sm font-semibold">
        {(["mine", "all"] as const).map((m) => (
          <button key={m} onClick={() => { setMode(m); setPicked(null); }}
            className={`rounded-full px-4 py-1.5 transition ${mode === m ? "bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-slate-500"}`}>
            {m === "mine" ? "내 일정" : "모두의 일정"}
          </button>
        ))}
      </div>

      <div className="card mt-4 select-none px-3 pb-4 pt-4">
        <div className="flex items-baseline justify-between px-2">
          <p className="text-[17px] font-bold">{periodLabel(meeting.dates, todayKST().slice(0, 4))}</p>
          <p className="text-[13px] text-slate-500" aria-live="polite">
            {mode === "all"
              ? <><span className="mr-1 inline-block h-2 w-2 rounded-full bg-accent align-middle" /> 모두 되는 날</>
              : status === "saving" ? "저장 중" : status === "error" ? <span className="text-rose-600">저장하지 못했어요</span> : `${mine.size}일 골랐어요`}
          </p>
        </div>
        <div className="sticky top-[49px] z-10 mt-2 grid grid-cols-7 gap-1 bg-white text-center text-[13px]">
          {WEEK.map((w, i) => (
            <button key={w} type="button" onClick={() => toggleWeekday(i)} disabled={mode === "all"}
              className={`rounded-lg py-1.5 font-medium ${i === 0 ? "text-rose-500" : i === 6 ? "text-sky-600" : "text-slate-500"} ${mode === "mine" ? "hover:bg-slate-100" : ""}`}
              aria-label={`${w}요일 전체 선택`}>
              {w}
            </button>
          ))}
        </div>
        {months.map(({ m, cells }) => (
          <div key={m} className="mt-3">
            {months.length > 1 && <p className="mb-1.5 px-2 text-[17px] font-bold">{Number(m.slice(5))}월</p>}
            <div className="grid grid-cols-7 gap-1">
              {cells.map((d, i) => {
                if (!d) return <div key={`e${i}`} />;
                if (!inPeriod.has(d)) {
                  return <div key={d} className="tnum flex aspect-square items-center justify-center text-[15px] text-slate-200">{Number(d.slice(8))}</div>;
                }
                const c = cell(d);
                return (
                  <button key={d} type="button" onClick={() => toggleDate(d)} style={c.style}
                    disabled={mode === "mine" && !selectable(d)} aria-pressed={mode === "mine" ? mine.has(d) : undefined}
                    aria-label={dateLabel(d)}
                    className={`tnum relative flex aspect-square flex-col items-center justify-center rounded-xl text-[15px] transition active:scale-95 ${c.className}`}>
                    {Number(d.slice(8))}
                    {c.dots > 0 && (
                      <span className="absolute bottom-[18%] flex gap-[3px]">
                        {Array.from({ length: c.dots }, (_, k) => <span key={k} className={`h-1 w-1 rounded-full ${c.dotClass}`} />)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {mode === "mine" && <p className="mt-3 px-2 text-[13px] text-slate-400">점 하나가 친구 한 명이에요.</p>}
      </div>

      {mode === "all" && pickedNames && (
        <div className="card mt-3">
          <p className="font-semibold">{dayLabel(picked!)} {weekdayLong(picked!)}</p>
          <p className="mt-2 text-sm"><span className="mr-2 font-semibold text-indigo-600">가능 {pickedNames.yes.length}</span>{pickedNames.yes.join(", ") || "없음"}</p>
          <p className="mt-1 text-sm text-slate-500"><span className="mr-2 font-semibold">안 됨 {pickedNames.no.length}</span>{pickedNames.no.join(", ") || "없음"}</p>
        </div>
      )}

      {byDate.length > 0 && (
        <div className="mt-10">
          <h3 className="text-[19px] font-bold tracking-[-0.03em]">날짜별로 누가 되나</h3>
          <ul className="mt-3 divide-y divide-line">
            {byDate.map((r) => {
              const all = total > 1 && r.count === total;
              const top = r.count === best;
              return (
                <li key={r.date} className="flex items-center gap-4 py-3.5">
                  <div className="w-[5.5rem] shrink-0">
                    <p className="tnum font-semibold">{dayLabel(r.date)}</p>
                    <p className="text-[13px] text-slate-500">{weekdayLong(r.date)}{mine.has(r.date) && <span className="text-indigo-600"> · 나</span>}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <AvatarStack names={r.names} size={24} max={6} />
                    <p className="mt-1 truncate text-[13px] text-slate-500">{r.names.join(", ")}</p>
                  </div>
                  <span className={`tnum shrink-0 text-sm font-semibold ${all ? "text-accent" : top ? "text-indigo-600" : "text-slate-400"}`}>
                    {all ? "모두" : `${r.count}/${total}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
