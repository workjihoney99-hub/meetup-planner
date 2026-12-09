"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { monthLabel, todayKST, upcomingMonths } from "@/lib/dates";
import { saveHostKey } from "@/lib/client";
import { PURPOSES, getPurpose } from "@/lib/purposes";
import { Arrow, AvatarStack } from "@/components/Avatars";

const STEPS = ["어떤 모임", "언제", "이름"] as const;

export default function Home() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [months, setMonths] = useState<string[]>([]);
  const [month, setMonth] = useState("");
  const [purpose, setPurpose] = useState(PURPOSES[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  // 이번 달은 방문할 때마다 브라우저에서 계산한다
  useEffect(() => {
    const list = upcomingMonths(todayKST(), 6);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMonths(list);
    setMonth(list[0]);
  }, []);

  useEffect(() => {
    if (step === 2) titleRef.current?.focus();
  }, [step]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step < 2) return setStep(step + 1);
    setError("");
    if (!title.trim()) return setError("모임 이름을 입력해주세요.");
    if (!month) return setError("만날 달을 골라주세요.");
    setBusy(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, month, purpose }),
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

  const p = getPurpose(purpose);

  return (
    <main className="flex flex-col gap-14">
      {/* 상단 내비 */}
      <nav className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-sm text-white">모</span>
          모여라
        </span>
        <a href="#create" className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold">시작하기</a>
      </nav>

      {/* 히어로 */}
      <section className="flex flex-col gap-6">
        <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
          🎉 로그인 없이 · 링크 하나로
        </span>
        <h1 className="display text-[44px] text-ink">
          단톡방에서<br />
          약속 잡느라<br />
          <span className="text-indigo-600">지치지 마세요.</span>
        </h1>
        <p className="max-w-sm text-[15px] leading-relaxed text-slate-600">
          친구들이 되는 날을 고르고 출발지를 찍으면, 모두에게 공평한 날짜와 번화가를 골라드려요.
        </p>
        <div className="flex items-center gap-3">
          <a href="#create" className="btn-big">약속 만들기 <Arrow /></a>
          <span className="text-xs text-slate-500">1분이면 끝</span>
        </div>

        {/* 미리보기 카드 */}
        <div className="relative mt-4 rounded-[2rem] bg-indigo-100 p-5 pb-6">
          <div className="rounded-3xl bg-white p-4 shadow-[0_20px_40px_-20px_rgba(35,33,32,0.35)]">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">🥂 친구 모임 · 12월</p>
                <p className="font-semibold">연말 동기 모임</p>
              </div>
              <AvatarStack names={["지헌", "민수", "영희", "수진", "태호"]} size={28} max={4} />
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px]">
              {["일", "월", "화", "수", "목", "금", "토"].map((w) => <span key={w} className="text-slate-400">{w}</span>)}
              {Array.from({ length: 14 }, (_, i) => {
                const heat = [0, 0, 1, 0, 2, 3, 4, 0, 1, 0, 2, 3, 5, 3][i];
                return (
                  <span key={i} className={`rounded-md py-1.5 ${heat === 5 ? "bg-emerald-500 font-bold text-white" : ""}`}
                    style={heat > 0 && heat < 5 ? { backgroundColor: `rgba(70,112,91,${0.12 + heat * 0.14})` } : undefined}>
                    {i + 8}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="absolute -bottom-5 right-4 flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white shadow-lg">
            ✨ 12/20(토) · 성수
          </div>
        </div>
      </section>

      {/* 이렇게 써요 */}
      <section className="flex flex-col gap-4">
        <p className="eyebrow">How it works</p>
        <h2 className="display text-3xl">세 단계면 약속 끝</h2>
        <ol className="flex flex-col gap-3">
          {[
            { t: "링크 보내기", d: "모임을 만들고 카톡으로 링크를 공유해요.", e: "🔗" },
            { t: "날짜·출발지 고르기", d: "친구들은 이름만 쓰고 되는 날과 출발지를 골라요.", e: "📅" },
            { t: "결과 확인", d: "다 되는 날과 공평한 번화가, 맛집까지 바로 보여요.", e: "✨" },
          ].map((s, i) => (
            <li key={s.t} className="flex items-start gap-4 rounded-3xl bg-white p-5 ring-1 ring-slate-200">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-xl">{s.e}</span>
              <div>
                <p className="text-xs font-semibold text-indigo-600">STEP {i + 1}</p>
                <p className="font-semibold">{s.t}</p>
                <p className="text-sm text-slate-600">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 만들기 위저드 */}
      <section id="create" className="scroll-mt-6">
        <form onSubmit={submit} className="flex flex-col gap-6 rounded-[2rem] bg-ink p-6 text-white">
          <div className="flex items-center justify-between">
            <p className="text-sm text-white/60">약속 만들기 · {step + 1}/3</p>
            <div className="flex gap-1.5">
              {STEPS.map((s, i) => (
                <button key={s} type="button" onClick={() => i <= step && setStep(i)} aria-label={`${i + 1}단계 ${s}`}
                  className={`h-1.5 rounded-full transition-all ${i === step ? "w-8 bg-indigo-300" : i < step ? "w-4 bg-white/70" : "w-4 bg-white/20"}`} />
              ))}
            </div>
          </div>

          {step === 0 && (
            <div className="flex flex-col gap-4">
              <h2 className="display text-3xl">어떤 모임이에요?</h2>
              <div className="grid grid-cols-2 gap-2">
                {PURPOSES.map((x) => (
                  <button key={x.id} type="button" onClick={() => setPurpose(x.id)} aria-pressed={purpose === x.id}
                    className={`flex flex-col items-start gap-1 rounded-2xl px-4 py-3 text-left text-sm transition ${purpose === x.id ? "bg-indigo-300 font-semibold text-ink" : "bg-white/10 hover:bg-white/15"}`}>
                    <span className="text-2xl">{x.emoji}</span>
                    {x.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-white/50">목적에 맞는 장소를 추천해요. 데이트는 와인바, 회식은 고깃집처럼요.</p>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-4">
              <h2 className="display text-3xl">몇 월에 만날까요?</h2>
              {months.length === 0 ? <div className="h-28" aria-busy="true" /> : (
                <div className="grid grid-cols-3 gap-2">
                  {months.map((m) => (
                    <button key={m} type="button" onClick={() => setMonth(m)} aria-pressed={month === m}
                      className={`rounded-2xl py-4 text-sm transition ${month === m ? "bg-indigo-300 font-semibold text-ink" : "bg-white/10 hover:bg-white/15"}`}>
                      {monthLabel(m)}
                    </button>
                  ))}
                </div>
              )}
              <p className="text-xs text-white/50">친구들이 이 달 달력에서 되는 날짜를 골라요.</p>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-4">
              <h2 className="display text-3xl">모임 이름을 지어주세요</h2>
              <input ref={titleRef} id="title" maxLength={50} placeholder={`예) 연말 ${p.label}`} value={title} onChange={(e) => setTitle(e.target.value)}
                className="w-full border-b-2 border-white/30 bg-transparent py-3 text-2xl outline-none placeholder:text-white/30 focus:border-indigo-300" />
              <p className="text-sm text-white/60">{p.emoji} {p.label} · {month && monthLabel(month)}</p>
            </div>
          )}

          {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            {step > 0
              ? <button type="button" className="text-sm text-white/60 underline-offset-4 hover:underline" onClick={() => setStep(step - 1)}>← 이전</button>
              : <span />}
            <button className="inline-flex items-center gap-3 rounded-full bg-white py-2 pl-6 pr-2 font-semibold text-ink disabled:opacity-40" disabled={busy}>
              {busy ? "만드는 중…" : step < 2 ? "다음" : "모임 만들고 링크 받기"}
              <Arrow dark />
            </button>
          </div>
        </form>
      </section>

      <footer className="text-center text-xs text-slate-400">모여라 · 친구 약속 잡기</footer>
    </main>
  );
}
