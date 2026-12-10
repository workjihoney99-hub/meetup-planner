"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { josa, monthLabel, todayKST, upcomingMonths, weekday } from "@/lib/dates";
import { monthDates, periodLabel, rangeDates } from "@/lib/logic";
import { forgetMeeting, loadMyMeetings, rememberMeeting, saveHostKey, type SavedMeeting } from "@/lib/client";
import { PURPOSES, getPurpose } from "@/lib/purposes";
import Icon from "@/components/Icon";
import { AvatarStack } from "@/components/Avatars";
import Sheet from "@/components/Sheet";
import PlaceSearch from "@/components/PlaceSearch";
import type { CandidatePlace, PlaceMode } from "@/lib/types";

const PLACE_MODES: { id: PlaceMode; blank: string; title: string; desc: string }[] = [
  { id: "recommend", blank: "추천받을래요", title: "추천받기", desc: "친구들 출발지를 모아서 모두가 오기 편한 동네를 찾아요" },
  { id: "fixed", blank: "정해뒀어요", title: "이미 정했어요", desc: "가게나 역을 넣어두면 친구들은 날짜만 골라요" },
  { id: "vote", blank: "투표할래요", title: "후보 중에 투표", desc: "2~5곳을 넣으면 친구들이 가고 싶은 곳에 투표해요" },
];
import { MeetingSkeleton } from "@/components/Skeleton";
import MonthRangePicker from "@/components/RangePicker";
import Link from "next/link";

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const SAMPLE = ["지헌", "민수", "영희", "수진", "태호"];

/** 문장 속 빈칸: 누르면 선택 시트가 열린다 */
function Blank({ text, onClick, label }: { text: string; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${label}: ${text}`} aria-haspopup="dialog"
      className="group inline-flex items-center gap-1 rounded-xl bg-indigo-50 py-0.5 pl-2.5 pr-1.5 align-baseline text-indigo-600 transition hover:bg-indigo-100 active:scale-[0.97]">
      <span>{text}</span>
      <Icon name="chevronDown" size={20} stroke={2.4} className="translate-y-[1px] text-indigo-400 transition group-hover:text-indigo-600" />
    </button>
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
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [mine, setMine] = useState<SavedMeeting[]>([]);
  const [purpose, setPurpose] = useState(PURPOSES[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"month" | "purpose" | "place" | null>(null);
  const [placeMode, setPlaceMode] = useState<PlaceMode>("recommend");
  const [places, setPlaces] = useState<CandidatePlace[]>([]);

  // 이번 달은 방문할 때마다 브라우저에서 계산한다
  useEffect(() => {
    const t = todayKST();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMonths(upcomingMonths(t, 24));
    setStart(`${t.slice(0, 7)}-01`);
    setEnd(monthDates(t.slice(0, 7)).at(-1)!);
    setMine(loadMyMeetings());
  }, []);

  const p = getPurpose(purpose);
  const month = start.slice(0, 7);
  const period = start && end ? periodLabel(rangeDates(start, end), todayKST().slice(0, 4)) : "";
  const autoTitle = period ? `${period.replace(/월~(\d+)월$/, "~$1월")} ${p.label}` : p.label;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!start || !end) return;
    if (placeMode === "fixed" && places.length !== 1) return setError("정해둔 장소를 검색해서 넣어주세요.");
    if (placeMode === "vote" && places.length < 2) return setError("투표할 장소 후보를 2곳 이상 넣어주세요.");
    setBusy(true);
    window.scrollTo({ top: 0 });
    try {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || autoTitle, start, end, purpose, placeMode, places: placeMode === "recommend" ? [] : places }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "모임을 만들지 못했어요.");
      saveHostKey(data.id, data.hostKey);
      rememberMeeting({ id: data.id, title: title.trim() || autoTitle, period, host: true });
      router.push(`/m/${data.id}?created=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "모임을 만들지 못했어요.");
      setBusy(false);
    }
  }

  const dates = month ? monthDates(month) : [];
  const cells: (string | null)[] = dates.length ? [...Array(weekday(dates[0])).fill(null), ...dates] : [];
  const inRange = dates.filter((d) => d >= start && d <= end);
  const best = inRange.reduce<string | null>((b, d) => (b === null || sampleCount(d) > sampleCount(b) ? d : b), null);

  // 만들기를 누르면 바로 다음 화면의 뼈대로 바꿔서 기다림이 느껴지지 않게 한다
  if (busy) return <MeetingSkeleton />;

  return (
    <main className="flex flex-col">
      {sheet === "month" && (
        <Sheet title="몇 월에 만날까요?" onClose={() => setSheet(null)}>
          <MonthRangePicker months={months} start={start.slice(0, 7)} end={end.slice(0, 7)}
            onDone={(a, b) => { setStart(`${a}-01`); setEnd(monthDates(b).at(-1)!); setSheet(null); }} />
        </Sheet>
      )}
      {sheet === "place" && (
        <Sheet title="장소는 어떻게 할까요?" onClose={() => setSheet(null)}>
          <ul className="-mx-2 flex flex-col">
            {PLACE_MODES.map((x) => {
              const on = x.id === placeMode;
              return (
                <li key={x.id}>
                  <button onClick={() => { setPlaceMode(x.id); setPlaces((prev) => (x.id === "fixed" ? prev.slice(0, 1) : prev)); setSheet(null); setError(""); }} aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3.5 text-left transition hover:bg-slate-50 active:scale-[0.99] ${on ? "bg-indigo-50 hover:bg-indigo-50" : ""}`}>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[17px] font-semibold ${on ? "text-indigo-700" : ""}`}>{x.title}</span>
                      <span className="block text-[13px] text-slate-500">{x.desc}</span>
                    </span>
                    {on && <Icon name="check" size={22} stroke={2.4} className="shrink-0 text-indigo-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
      {sheet === "purpose" && (
        <Sheet title="어떤 모임이에요?" onClose={() => setSheet(null)}>
          <ul className="-mx-2 flex flex-col">
            {PURPOSES.map((x) => {
              const on = x.id === purpose;
              return (
                <li key={x.id}>
                  <button onClick={() => { setPurpose(x.id); setSheet(null); }} aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3.5 text-left transition hover:bg-slate-50 active:scale-[0.99] ${on ? "bg-indigo-50 hover:bg-indigo-50" : ""}`}>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[17px] font-semibold ${on ? "text-indigo-700" : ""}`}>{x.label}</span>
                      <span className="block truncate text-[13px] text-slate-500">{x.tabs.map((t) => t.label).join(", ")} 추천</span>
                    </span>
                    {on && <Icon name="check" size={22} stroke={2.4} className="shrink-0 text-indigo-600" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
      <nav className="flex h-12 items-center">
        <span className="text-[19px] font-extrabold tracking-[-0.05em]">모여라</span>
      </nav>

      {mine.length > 0 && (
        <section className="mt-4">
          <h2 className="text-[19px] font-bold tracking-[-0.03em]">내 약속</h2>
          <ul className="mt-2 divide-y divide-line">
            {mine.slice(0, 6).map((x) => (
              <li key={x.id} className="flex items-center gap-2">
                <Link href={`/m/${x.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{x.title}</span>
                    <span className="block text-[13px] text-slate-500">{x.period}{x.host && <span className="ml-1.5 text-indigo-600">내가 만든 약속</span>}</span>
                  </span>
                  <Icon name="arrowRight" size={18} className="shrink-0 text-slate-400" />
                </Link>
                <button aria-label={`${x.title} 목록에서 지우기`} className="rounded-full p-2 text-slate-300 hover:bg-slate-100 hover:text-slate-500"
                  onClick={() => { forgetMeeting(x.id); setMine(loadMyMeetings()); }}>
                  <Icon name="close" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={mine.length > 0 ? "pt-14" : "pt-8"}>
        <h1 className="text-[34px] font-bold leading-[1.18] tracking-[-0.04em]">
          약속 잡기,<br />링크 하나면 돼요
        </h1>
        <p className="subtitle mt-3 max-w-[22rem]">
          친구들이 되는 날을 고르고 출발지를 찍으면 모두가 오기 편한 날짜와 동네를 찾아드려요.
        </p>
      </section>

      <form onSubmit={submit} className="card mt-8 flex flex-col p-6">
        <p className="text-[26px] font-bold leading-[1.55] tracking-[-0.035em]">
          {period ? <Blank label="만날 달" text={period} onClick={() => setSheet("month")} /> : <span className="skel inline-block h-8 w-40 align-middle" />}
          {" "}중에<br />
          <Blank label="모임 종류" text={p.label} onClick={() => setSheet("purpose")} />
          <span>{josa(p.label, "을를").slice(p.label.length)}</span><br />
          잡아볼게요<br />
          장소는{" "}
          <Blank label="장소 정하기" text={PLACE_MODES.find((x) => x.id === placeMode)!.blank} onClick={() => setSheet("place")} />
        </p>

        {placeMode !== "recommend" && (
          <div className="mt-6">
            <p className="label">{placeMode === "fixed" ? "만날 장소" : "장소 후보"}</p>
            <PlaceSearch places={places} onChange={(n) => { setPlaces(n); setError(""); }} single={placeMode === "fixed"} />
          </div>
        )}

        <label htmlFor="title" className="label mt-8">모임 이름</label>
        <input id="title" className="input" maxLength={50} placeholder={autoTitle} value={title} onChange={(e) => setTitle(e.target.value)} />

        {error && <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p>}
        <button className="btn-cta mt-5" disabled={busy || !start}>{busy ? "만드는 중" : "링크 만들기"}</button>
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
              const c = d >= start && d <= end ? sampleCount(d) : 0;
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
