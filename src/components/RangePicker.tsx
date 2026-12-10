"use client";

import { useState } from "react";
import { monthDates } from "@/lib/logic";

export const MAX_MONTHS = 3;

/** 만날 달을 고른다: 처음 누른 달 ~ 마지막 누른 달 (최대 3개월) */
export default function MonthRangePicker({ months, start, end, onDone }: {
  months: string[]; start: string; end: string; onDone: (startMonth: string, endMonth: string) => void;
}) {
  const [a, setA] = useState(start);
  const [b, setB] = useState<string | null>(end);
  const [note, setNote] = useState("");
  const [fresh, setFresh] = useState(true); // 시트를 연 뒤 첫 탭은 항상 새로 고르기
  const idx = (m: string) => months.indexOf(m);

  // 한 번 누르면 그 달 하나, 이어서 뒤의 달을 누르면 거기까지 늘어난다. 다시 누르면 새로 고른다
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

  const label = (m: string) => `${Number(m.slice(5))}월`;
  const count = b ? idx(b) - idx(a) + 1 : 1;
  const days = b ? months.slice(idx(a), idx(b) + 1).reduce((n, m) => n + monthDates(m).length, 0) : 0;

  return (
    <div className="flex flex-col">
      <p className="-mt-2 mb-4 text-sm text-slate-500">여러 달이면 첫 달과 마지막 달을 차례로 눌러주세요. 최대 {MAX_MONTHS}개월이에요.</p>
      <div className="grid grid-cols-3 gap-2">
        {months.map((m, i) => {
          const on = m === a || m === b;
          const inside = b !== null && idx(m) > idx(a) && idx(m) < idx(b);
          return (
            <button key={m} onClick={() => tap(m)} aria-pressed={on || inside}
              className={`flex flex-col items-start rounded-2xl px-4 py-3.5 text-left transition active:scale-[0.97] ${on ? "bg-ink text-white" : inside ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 hover:bg-slate-200"}`}>
              <span className={`text-[13px] ${on ? "text-white/60" : "text-slate-500"}`}>{i === 0 ? "이번 달" : i === 1 ? "다음 달" : m.slice(0, 4)}</span>
              <span className="tnum text-[22px] font-bold tracking-[-0.03em]">{label(m)}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p className="font-semibold">{b ? (a === b ? label(a) : `${label(a)}~${label(b)}`) : `${label(a)}부터`}</p>
          <p className={`text-[13px] ${note ? "text-rose-600" : "text-slate-500"}`}>
            {note || `${count}개월, ${days}일 중에서 친구들이 골라요`}
          </p>
        </div>
        <button className="btn-primary shrink-0 px-6" disabled={!b} onClick={() => b && onDone(a, b)}>확인</button>
      </div>
    </div>
  );
}
