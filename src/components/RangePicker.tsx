"use client";

import { useState } from "react";
import { monthDates } from "@/lib/logic";
import Icon from "./Icon";

export const MAX_MONTHS = 3;

const SEASONS = [
  { name: "봄", from: 3 },
  { name: "여름", from: 6 },
  { name: "가을", from: 9 },
  { name: "겨울", from: 12 },
];

/**
 * 만날 달을 고른다. 연도를 넘기며 달을 누르고, 뒤의 달을 이어서 누르면 기간이 된다 (최대 3개월).
 * months: 고를 수 있는 달 목록 (이번 달부터 순서대로)
 */
export default function MonthRangePicker({ months, start, end, onDone }: {
  months: string[]; start: string; end: string; onDone: (startMonth: string, endMonth: string) => void;
}) {
  const [a, setA] = useState(start);
  const [b, setB] = useState(end);
  const [fresh, setFresh] = useState(true); // 시트를 연 뒤 첫 탭은 항상 새로 고르기
  const [note, setNote] = useState("");
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const [year, setYear] = useState(start.slice(0, 4));
  const idx = (m: string) => months.indexOf(m);
  const thisYear = months[0].slice(0, 4);

  function tap(m: string) {
    setNote("");
    if (!fresh && a === b && idx(m) > idx(a)) {
      if (idx(m) - idx(a) + 1 > MAX_MONTHS) { setNote(`최대 ${MAX_MONTHS}개월까지 고를 수 있어요.`); return; }
      setB(m);
      return;
    }
    setFresh(false);
    setA(m);
    setB(m);
  }

  // 바로가기: 다음 달, 그리고 아직 안 지난 가장 가까운 계절(3개월)
  const shortcuts: { label: string; a: string; b: string }[] = [];
  if (months[1]) shortcuts.push({ label: "다음 달", a: months[1], b: months[1] });
  for (const s of SEASONS) {
    const first = months.find((m) => Number(m.slice(5)) === s.from);
    if (!first) continue;
    const last = months[idx(first) + 2];
    if (!last) continue;
    const y = first.slice(0, 4);
    shortcuts.push({ label: `${y === thisYear ? "" : `${y.slice(2)}년 `}${s.name}`, a: first, b: last });
  }
  shortcuts.sort((x, y) => idx(x.a) - idx(y.a));

  const label = (m: string) => `${Number(m.slice(5))}월`;
  const yearOf = (m: string) => (m.slice(0, 4) === thisYear ? "" : `${m.slice(0, 4)}년 `);
  const count = idx(b) - idx(a) + 1;
  const days = months.slice(idx(a), idx(b) + 1).reduce((n, m) => n + monthDates(m).length, 0);
  const yi = years.indexOf(year);

  return (
    <div className="flex flex-col">
      <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-4">
        {shortcuts.map((s) => {
          const on = s.a === a && s.b === b;
          return (
            <button key={s.label} onClick={() => { setA(s.a); setB(s.b); setYear(s.a.slice(0, 4)); setFresh(false); setNote(""); }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${on ? "bg-ink text-white" : "bg-slate-100 text-slate-600"}`}>
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <button aria-label="이전 해" disabled={yi <= 0} onClick={() => setYear(years[yi - 1])}
          className="rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-200">
          <Icon name="chevronLeft" size={20} />
        </button>
        <p className="tnum text-[17px] font-bold">{year}년</p>
        <button aria-label="다음 해" disabled={yi >= years.length - 1} onClick={() => setYear(years[yi + 1])}
          className="rounded-full p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-200">
          <Icon name="chevronRight" size={20} />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-y-2">
        {Array.from({ length: 12 }, (_, i) => {
          const m = `${year}-${String(i + 1).padStart(2, "0")}`;
          const ok = idx(m) >= 0;
          const edgeA = m === a, edgeB = m === b;
          const inside = idx(m) > idx(a) && idx(m) < idx(b);
          const ranged = a !== b && (edgeA || edgeB || inside);
          return (
            <div key={m} className={`flex h-14 items-center justify-center ${ranged ? "bg-indigo-50" : ""} ${ranged && edgeA ? "rounded-l-2xl" : ""} ${ranged && edgeB ? "rounded-r-2xl" : ""} ${ranged && i % 4 === 0 && !edgeA ? "rounded-l-lg" : ""} ${ranged && i % 4 === 3 && !edgeB ? "rounded-r-lg" : ""}`}>
              <button disabled={!ok} onClick={() => tap(m)} aria-label={`${year}년 ${i + 1}월`} aria-pressed={edgeA || edgeB || inside}
                className={`tnum flex h-12 w-[4.25rem] items-center justify-center rounded-2xl text-[17px] font-semibold transition active:scale-95
                  ${!ok ? "text-slate-200" : edgeA || edgeB ? "bg-ink text-white" : inside ? "text-indigo-800" : "text-ink hover:bg-slate-100"}`}>
                {i + 1}월
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p className="font-semibold">{a === b ? `${yearOf(a)}${label(a)}` : `${yearOf(a)}${label(a)}~${a.slice(0, 4) !== b.slice(0, 4) ? yearOf(b) : ""}${label(b)}`}</p>
          <p className={`text-[13px] ${note ? "text-rose-600" : "text-slate-500"}`}>
            {note || (a === b ? "뒤의 달을 이어서 누르면 기간이 돼요 (최대 3개월)" : `${count}개월, ${days}일 중에서 친구들이 골라요`)}
          </p>
        </div>
        <button className="btn-primary shrink-0 px-6" onClick={() => onDone(a, b)}>확인</button>
      </div>
    </div>
  );
}
