"use client";

import { useState } from "react";
import { MAX_RANGE_DAYS, monthDates, periodLabel, rangeDates } from "@/lib/logic";
import { weekday } from "@/lib/dates";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];

function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 시작일과 끝날을 눌러 기간을 고르는 달력 */
export default function RangePicker({ today, months, start, end, onDone }: {
  today: string; months: string[]; start: string; end: string; onDone: (start: string, end: string) => void;
}) {
  const [a, setA] = useState<string>(start);
  const [b, setB] = useState<string | null>(end);
  const [note, setNote] = useState("");

  const nextMonth = months[1];
  const presets: { label: string; s: string; e: string }[] = [
    { label: "2주", s: today, e: addDays(today, 13) },
    { label: "4주", s: today, e: addDays(today, 27) },
    { label: "이번 달", s: today, e: monthDates(months[0]).at(-1)! },
    { label: "다음 달", s: `${nextMonth}-01`, e: monthDates(nextMonth).at(-1)! },
  ];

  function tap(d: string) {
    setNote("");
    if (b !== null || d < a) { setA(d); setB(null); return; }
    if (rangeDates(a, d).length > MAX_RANGE_DAYS) { setNote(`최대 ${MAX_RANGE_DAYS}일까지 고를 수 있어요.`); return; }
    setB(d);
  }

  const days = b ? rangeDates(a, b).length : 1;

  return (
    <div className="flex flex-col">
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-3">
        {presets.map((p) => {
          const on = p.s === a && p.e === b;
          return (
            <button key={p.label} onClick={() => { setA(p.s); setB(p.e); setNote(""); }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${on ? "bg-ink text-white" : "bg-slate-100 text-slate-600"}`}>
              {p.label}
            </button>
          );
        })}
      </div>

      <div className="-mx-5 max-h-[52vh] overflow-y-auto border-y border-line px-5">
        {months.map((m) => {
          const ds = monthDates(m);
          return (
            <div key={m} className="py-4">
              <p className="mb-2 px-1 font-bold">{m.slice(0, 4) !== today.slice(0, 4) ? `${m.slice(0, 4)}년 ` : ""}{Number(m.slice(5))}월</p>
              <div className="grid grid-cols-7 text-center text-[12px] text-slate-400">
                {WEEK.map((w) => <span key={w} className="pb-1">{w}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {Array.from({ length: weekday(ds[0]) }, (_, i) => <span key={`e${i}`} />)}
                {ds.map((d) => {
                  const past = d < today;
                  const isA = d === a, isB = d === b;
                  const inside = b !== null && d > a && d < b;
                  const edge = isA || isB;
                  return (
                    <button key={d} disabled={past} onClick={() => tap(d)} aria-label={d} aria-pressed={edge || inside}
                      className={`tnum relative flex h-10 items-center justify-center text-[15px] ${past ? "text-slate-300" : ""}
                        ${inside ? "bg-indigo-50 text-indigo-800" : ""}
                        ${isA && b && a !== b ? "rounded-l-full bg-indigo-50" : ""} ${isB && a !== b ? "rounded-r-full bg-indigo-50" : ""}`}>
                      <span className={`flex h-10 w-10 items-center justify-center rounded-full ${edge ? "bg-ink font-semibold text-white" : ""}`}>
                        {Number(d.slice(8))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 pt-4">
        <div className="min-w-0">
          <p className="truncate font-semibold">{b ? periodLabel(rangeDates(a, b)) : `${Number(a.slice(5, 7))}월 ${Number(a.slice(8))}일부터`}</p>
          <p className={`text-[13px] ${note ? "text-rose-600" : "text-slate-500"}`}>{note || (b ? `${days}일 동안 친구들이 골라요` : "끝나는 날을 눌러주세요")}</p>
        </div>
        <button className="btn-primary shrink-0 px-6" disabled={!b} onClick={() => b && onDone(a, b)}>확인</button>
      </div>
    </div>
  );
}

export { addDays };
