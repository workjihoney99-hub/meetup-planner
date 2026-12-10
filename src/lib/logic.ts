import type { SlotKey } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12" → 그 달의 모든 날짜 */
export function monthDates(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`);
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export function isValidMonth(s: unknown): s is string {
  return typeof s === "string" && MONTH_RE.test(s);
}

/** 날짜별 가능한 사람 수 */
export function countByDate(people: { slots: SlotKey[] }[]): Map<SlotKey, number> {
  const counts = new Map<SlotKey, number>();
  for (const p of people) for (const s of new Set(p.slots)) counts.set(s, (counts.get(s) ?? 0) + 1);
  return counts;
}

export interface DateRank {
  date: string;
  count: number;
  names: string[];
}

/** 많은 사람이 되는 날짜 순 (같으면 빠른 날짜 먼저) */
export function bestDates(dates: string[], people: { name: string; slots: SlotKey[] }[], limit = 3): DateRank[] {
  const sets = people.map((p) => ({ name: p.name, slots: new Set(p.slots) }));
  return dates
    .map((date) => {
      const names = sets.filter((p) => p.slots.has(date)).map((p) => p.name);
      return { date, count: names.length, names };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date))
    .slice(0, limit);
}

/** 두 좌표 사이 직선거리 (km) */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 번화가 중에서 모두에게 공평한 곳을 고른다.
 * 가장 먼 사람의 거리가 짧은 순, 같으면 평균 거리가 짧은 순.
 */
export function recommendHotspots<T extends { lat: number; lng: number }>(
  people: { lat: number; lng: number }[],
  hotspots: T[],
  limit = 3,
): (T & { maxKm: number; avgKm: number })[] {
  if (people.length === 0) return [];
  return hotspots
    .map((h) => {
      const ds = people.map((p) => distanceKm(p, h));
      const round1 = (n: number) => Math.round(n * 10) / 10;
      return { ...h, maxKm: round1(Math.max(...ds)), avgKm: round1(ds.reduce((s, d) => s + d, 0) / ds.length) };
    })
    .sort((a, b) => a.maxKm - b.maxKm || a.avgKm - b.avgKm)
    .slice(0, limit);
}

/** 좌표 평균으로 구한 중간지점 */
export function midpoint(points: { lat: number; lng: number }[]): { lat: number; lng: number } | null {
  if (points.length === 0) return null;
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  return { lat, lng };
}

/** 소수점 자리수로 좌표를 뭉갠다. 3자리 ≈ 100m, 2자리 ≈ 1km */
export function roundCoord(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" && typeof lng === "number" &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
  );
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function isValidDate(s: unknown): s is string {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
/** "12/20(토)" */
export function dateLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${WEEKDAYS[d.getUTCDay()]})`;
}

export const MAX_RANGE_DAYS = 92;

/** start~end(포함) 사이의 모든 날짜. 잘못됐으면 빈 배열 */
export function rangeDates(start: string, end: string): string[] {
  if (!isValidDate(start) || !isValidDate(end) || start > end) return [];
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`).getTime();
  while (d.getTime() <= last && out.length <= MAX_RANGE_DAYS) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/** 날짜 목록에 들어 있는 달들 ("2026-12", "2027-01", ...) */
export function monthsOf(dates: string[]): string[] {
  return [...new Set(dates.map((d) => d.slice(0, 7)))];
}

/** 기간 이름: 한 달 전체면 "12월", 아니면 "12월 15일~1월 10일" */
export function periodLabel(dates: string[], thisYear?: string): string {
  if (dates.length === 0) return "";
  // 올해가 아니면 앞에 연도를 붙인다 ("2027년 7월~8월")
  if (thisYear && dates[0].slice(0, 4) !== thisYear) return `${dates[0].slice(0, 4)}년 ${periodLabel(dates)}`;
  const a = dates[0], b = dates[dates.length - 1];
  const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  const months = monthsOf(dates);
  const mo = (m: string) => `${Number(m.slice(5, 7))}월`;
  const fullMonths = a.endsWith("-01") && b === monthDates(months[months.length - 1]).at(-1);
  if (fullMonths) return months.length === 1 ? mo(months[0]) : `${mo(months[0])}~${mo(months[months.length - 1])}`;
  if (a === b) return md(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${md(a)}~${Number(b.slice(8))}일`;
  return `${md(a)}~${md(b)}`;
}
