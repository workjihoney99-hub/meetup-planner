"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { monthLabel, todayKST, upcomingMonths } from "@/lib/dates";
import { saveHostKey } from "@/lib/client";
import { PURPOSES } from "@/lib/purposes";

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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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

  return (
    <main className="flex flex-col gap-4">
      <header className="rounded-[2rem] bg-indigo-100 px-6 pb-10 pt-12 text-center">
        <h1 className="text-5xl font-medium tracking-tight text-indigo-700">모여라</h1>
        <p className="mx-auto mt-3 max-w-xs text-[15px] leading-relaxed text-slate-700">
          링크 하나로 <span className="chip">다 같이 되는 날</span>과<br />
          <span className="chip">모두에게 공평한 핫플</span>을 찾아요
        </p>
        <a href="#create" className="btn-primary mt-6">
          약속 만들기
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-ink">→</span>
        </a>
        <p className="mt-3 text-xs text-slate-500">로그인 없이, 이름만으로 참여해요</p>
      </header>

      <form id="create" onSubmit={submit} className="flex scroll-mt-4 flex-col gap-4">
        <section className="card">
          <label className="label" htmlFor="title">모임 이름</label>
          <input id="title" className="input" maxLength={50} placeholder="예) 연말 동기 모임" value={title} onChange={(e) => setTitle(e.target.value)} />
        </section>

        <section className="card">
          <span className="label">어떤 모임이에요?</span>
          <div className="flex flex-wrap gap-2">
            {PURPOSES.map((p) => (
              <button key={p.id} type="button" onClick={() => setPurpose(p.id)} aria-pressed={purpose === p.id}
                className={`rounded-full border px-3 py-2 text-sm ${purpose === p.id ? "border-ink bg-ink font-semibold text-white" : "border-slate-300 bg-white hover:bg-indigo-50"}`}>
                {p.emoji} {p.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">목적에 맞는 장소(예: 데이트는 와인바, 회식은 고깃집)를 추천해요.</p>
        </section>

        <section className="card">
          <span className="label">몇 월에 만날까요?</span>
          {months.length === 0 ? (
            <div className="h-28" aria-busy="true" />
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {months.map((m) => (
                <button key={m} type="button" onClick={() => setMonth(m)} aria-pressed={month === m}
                  className={`rounded-2xl border px-2 py-3 text-sm ${month === m ? "border-indigo-600 bg-indigo-100 font-semibold text-indigo-800" : "border-slate-300 bg-white hover:bg-indigo-50"}`}>
                  {monthLabel(m)}
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">참여자들이 이 달 달력에서 되는 날짜를 골라요.</p>
        </section>

        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-primary py-4 text-base" disabled={busy}>
          {busy ? "만드는 중…" : "모임 만들고 링크 받기"}
          {!busy && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-ink">→</span>}
        </button>
      </form>
    </main>
  );
}
