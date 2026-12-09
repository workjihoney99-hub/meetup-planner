"use client";

import { useEffect, useMemo, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** 서울 기준 오늘 날짜 */
function todayKST(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

export default function DatePicker({ value, onChange }: { value: string[]; onChange: (dates: string[]) => void }) {
  // 오늘 날짜는 방문할 때마다 브라우저에서 계산한다 (미리 렌더링된 날짜가 남지 않게)
  const [today, setToday] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ y: 0, m: 0 });
  const selected = useMemo(() => new Set(value), [value]);
  useEffect(() => {
    const t = todayKST();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToday(t);
    setCursor({ y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1 });
  }, []);
  if (!today) return <div className="h-72" aria-busy="true" />;

  const first = new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => ymd(cursor.y, cursor.m, i + 1))];

  const move = (delta: number) => setCursor(({ y, m }) => {
    const n = m + delta;
    return { y: y + Math.floor(n / 12), m: ((n % 12) + 12) % 12 };
  });
  const toggle = (d: string) => {
    const next = new Set(selected);
    if (next.has(d)) next.delete(d); else next.add(d);
    onChange([...next].sort());
  };

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="rounded-lg px-3 py-1 text-lg text-slate-500 hover:bg-slate-100" onClick={() => move(-1)} aria-label="이전 달">‹</button>
        <span className="font-semibold">{cursor.y}년 {cursor.m + 1}월</span>
        <button type="button" className="rounded-lg px-3 py-1 text-lg text-slate-500 hover:bg-slate-100" onClick={() => move(1)} aria-label="다음 달">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
        {["일", "월", "화", "수", "목", "금", "토"].map((w, i) => (
          <div key={w} className={i === 0 ? "text-rose-500" : i === 6 ? "text-sky-600" : ""}>{w}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const past = d < today;
          const on = selected.has(d);
          return (
            <button
              key={d}
              type="button"
              disabled={past}
              onClick={() => toggle(d)}
              aria-pressed={on}
              className={`aspect-square rounded-lg text-sm transition ${
                on ? "bg-indigo-600 font-semibold text-white" : past ? "text-slate-300" : "bg-slate-100 hover:bg-indigo-100"
              } ${d === today && !on ? "ring-1 ring-indigo-400" : ""}`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">{value.length > 0 ? `${value.length}일 선택됨` : "후보 날짜를 눌러서 골라주세요"}</p>
    </div>
  );
}
