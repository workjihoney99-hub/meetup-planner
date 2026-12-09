"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { josa, monthLabel, todayKST, upcomingMonths, weekday } from "@/lib/dates";
import { monthDates } from "@/lib/logic";
import { saveHostKey } from "@/lib/client";
import { PURPOSES, getPurpose } from "@/lib/purposes";
import Icon from "@/components/Icon";
import { AvatarStack } from "@/components/Avatars";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const SAMPLE = ["지헌", "민수", "영희", "수진", "태호"];

/** 문장 속 빈칸처럼 보이는 선택 상자 */
function Blank({ value, onChange, options, label }: {
  value: string; onChange: (v: string) => void; options: { value: string; text: string }[]; label: string;
}) {
  const current = options.find((o) => o.value === value)?.text ?? "";
  return (
    <span className="relative inline-flex items-center gap-1 border-b-2 border-indigo-600 pb-0.5 text-indigo-600">
      <span>{current}</span>
      <Icon name="chevronDown" size={22} stroke={2.4} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
    </span>
  );
}

/** 미리보기용 가짜 응답 수 (날짜마다 고정) */
function sampleCount(date: string) {
  const d = Number(date.slice(8));
  const w = weekday(date);
  const base = w === 5 || w === 6 ? 3 : w === 0 ? 2 : 1;
  return Math.min(5, Math.max(0, base + ((d * 7) % 4) - 1));
}

export default function Home() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [months, setMonths] = useState<string[]>([]);
  const [month, setMonth] = useState("");
  const [purpose, setPurpose] = useState(PURPOSES[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 이번 달은 방문할 때마다 브라우저에서 계산한다
  useEffect(() => {
    const list = upcomingMonths(todayKST(), 6);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMonths(list);
    setMonth(list[0]);
  }, []);

  const p = getPurpose(purpose);
  const m = month ? Number(month.slice(5)) : 0;
  const autoTitle = month ? `${m}월 ${p.label}` : p.label;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!month) return;
    setBusy(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || autoTitle, month, purpose }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "모임을 만들지 못했어요.");
      saveHostKey(data.id, data.hostKey);
      router.push(`/m/${data.id}?created=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "모임을 만들지 못했어요.");
      setBusy(false);
    }
  }

  const dates = month ? monthDates(month) : [];
  const cells: (string | null)[] = dates.length ? [...Array(weekday(dates[0])).fill(null), ...dates] : [];
  const best = dates.reduce<string | null>((b, d) => (b === null || sampleCount(d) > sampleCount(b) ? d : b), null);

  return (
    <main className="flex flex-col">
      <nav className="flex h-12 items-center">
        <span className="text-[19px] font-extrabold tracking-[-0.05em]">모여라</span>
      </nav>

      <section className="pt-8">
        <h1 className="text-[34px] font-bold leading-[1.18] tracking-[-0.04em]">
          약속 잡기,<br />링크 하나면 돼요
        </h1>
        <p className="subtitle mt-3 max-w-[22rem]">
          친구들이 되는 날을 고르고 출발지를 찍으면 모두가 오기 편한 날짜와 동네를 찾아드려요.
        </p>
      </section>

      <form onSubmit={submit} className="card mt-8 flex flex-col p-6">
        <p className="text-[26px] font-bold leading-[1.55] tracking-[-0.035em]">
          {months.length > 0 ? (
            <Blank label="만날 달" value={month} onChange={setMonth} options={months.map((x) => ({ value: x, text: monthLabel(x).replace(/^\d+년 /, "") }))} />
          ) : <span className="text-slate-300">12월</span>}
          에<br />
          <Blank label="모임 종류" value={purpose} onChange={setPurpose} options={PURPOSES.map((x) => ({ value: x.id, text: x.label }))} />
          <span>{josa(p.label, "을를").slice(p.label.length)}</span><br />
          잡아볼게요
        </p>

        <label htmlFor="title" className="label mt-8">모임 이름</label>
        <input id="title" className="input" maxLength={50} placeholder={autoTitle} value={title} onChange={(e) => setTitle(e.target.value)} />

        {error && <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-cta mt-5" disabled={busy || !month}>{busy ? "만드는 중" : "링크 만들기"}</button>
        <p className="mt-3 text-center text-[13px] text-slate-500">가입 없이 바로 시작해요</p>
      </form>

      {/* 친구들이 보게 될 달력 미리보기: 고른 달에 맞춰 바뀐다 */}
      <section className="mt-16">
        <h2 className="text-[22px] font-bold tracking-[-0.03em]">친구들은 이렇게 골라요</h2>
        <p className="subtitle mt-1">각자 되는 날을 누르면 겹치는 날이 진해져요.</p>
        <div className="mt-5 rounded-3xl bg-indigo-800 p-5 text-white">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{month ? monthLabel(month) : ""}</p>
            <AvatarStack names={SAMPLE} size={26} max={5} ring="ring-indigo-800" />
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[13px]">
            {WEEK.map((w) => <span key={w} className="pb-1 text-white/50">{w}</span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`e${i}`} />;
              const c = sampleCount(d);
              const top = d === best;
              return (
                <span key={d} className={`tnum flex aspect-square items-center justify-center rounded-xl ${top ? "bg-accent font-bold" : ""}`}
                  style={!top && c > 0 ? { backgroundColor: `rgba(255,255,255,${0.05 + c * 0.07})` } : undefined}>
                  {Number(d.slice(8))}
                </span>
              );
            })}
          </div>
          {best && (
            <p className="mt-4 text-sm text-white/80">
              <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" />
              {Number(best.slice(5, 7))}월 {Number(best.slice(8))}일에 가장 많이 모일 수 있어요
            </p>
          )}
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-[22px] font-bold tracking-[-0.03em]">약속이 정해지기까지</h2>
        <dl className="mt-4 divide-y divide-line border-y border-line">
          {[
            ["링크 보내기", "카카오톡으로 링크를 보내면 친구들은 이름만 쓰고 들어와요."],
            ["날짜와 출발지", "각자 되는 날을 고르고, 집이나 회사 근처를 지도에 찍어요."],
            ["결과", "다 같이 되는 날과 가장 먼 사람도 오기 편한 동네 세 곳, 그 근처 가게까지 보여줘요."],
          ].map(([t, d]) => (
            <div key={t} className="grid grid-cols-[6.5rem_1fr] gap-3 py-4">
              <dt className="font-semibold">{t}</dt>
              <dd className="text-[15px] leading-relaxed text-slate-600">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="mt-16 text-[13px] text-slate-400">모여라</footer>
    </main>
  );
}
