/** 서울 기준 오늘 날짜 (YYYY-MM-DD). 브라우저에서 호출할 것 */
export function todayKST(): string {
  return new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** "2026-12" → 2026년 12월 */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return `${y}년 ${m}월`;
}

/** 이번 달부터 n개월 */
export function upcomingMonths(today: string, n: number): string[] {
  let y = Number(today.slice(0, 4));
  let m = Number(today.slice(5, 7));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/** 날짜의 요일 (0=일) */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

const WEEK_LONG = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

/** "2026-12-20" → "12월 20일" */
export function dayLabel(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
}

/** "2026-12-20" → "일요일" */
export function weekdayLong(date: string): string {
  return WEEK_LONG[weekday(date)];
}

/** 받침에 맞는 조사 (을/를, 이/가, 과/와, 은/는) */
export function josa(word: string, pair: "을를" | "이가" | "과와" | "은는"): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const has = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (has ? pair[0] : pair[1]);
}

/** "성수" → "성수예요", "홍대" → "홍대예요", "을지로" → "을지로예요", "강남역" → "강남역이에요" */
export function ieyo(word: string): string {
  return josa(word, "이가").endsWith("이") ? `${word}이에요` : `${word}예요`;
}
