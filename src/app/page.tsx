"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import DatePicker from "@/components/DatePicker";

const HOURS = Array.from({ length: 25 }, (_, h) => h);

export default function Home() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [startHour, setStartHour] = useState(10);
  const [endHour, setEndHour] = useState(22);
  const [slotMinutes, setSlotMinutes] = useState<30 | 60>(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!title.trim()) return setError("모임 이름을 입력해주세요.");
    if (dates.length === 0) return setError("후보 날짜를 하나 이상 골라주세요.");
    if (endHour <= startHour) return setError("끝나는 시각이 시작 시각보다 늦어야 해요.");
    setBusy(true);
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, dates, startMinute: startHour * 60, endMinute: endHour * 60, slotMinutes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "모임을 만들지 못했어요.");
      router.push(`/m/${data.id}?created=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "모임을 만들지 못했어요.");
      setBusy(false);
    }
  }

  return (
    <main className="flex flex-col gap-4">
      <header className="py-2">
        <h1 className="text-2xl font-bold">모여라 👋</h1>
        <p className="mt-1 text-sm text-slate-600">링크 하나로 다 같이 되는 시간과 만나기 좋은 중간지점을 찾아요.</p>
      </header>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <section className="card">
          <label className="label" htmlFor="title">모임 이름</label>
          <input id="title" className="input" maxLength={50} placeholder="예) 연말 동기 모임" value={title} onChange={(e) => setTitle(e.target.value)} />
        </section>

        <section className="card">
          <span className="label">후보 날짜</span>
          <DatePicker value={dates} onChange={setDates} />
        </section>

        <section className="card">
          <span className="label">시간대</span>
          <div className="flex items-center gap-2">
            <select className="input" value={startHour} onChange={(e) => setStartHour(Number(e.target.value))} aria-label="시작 시각">
              {HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{h}시</option>)}
            </select>
            <span className="text-slate-500">~</span>
            <select className="input" value={endHour} onChange={(e) => setEndHour(Number(e.target.value))} aria-label="끝 시각">
              {HOURS.slice(1).map((h) => <option key={h} value={h}>{h}시</option>)}
            </select>
          </div>
          <div className="mt-3 flex gap-2">
            {([60, 30] as const).map((m) => (
              <button key={m} type="button" onClick={() => setSlotMinutes(m)}
                className={`flex-1 rounded-xl border px-3 py-2 text-sm ${slotMinutes === m ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-700" : "border-slate-300 bg-white"}`}>
                {m === 60 ? "1시간 단위" : "30분 단위"}
              </button>
            ))}
          </div>
        </section>

        {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-primary py-4 text-base" disabled={busy}>{busy ? "만드는 중…" : "모임 만들고 링크 받기"}</button>
      </form>
    </main>
  );
}
