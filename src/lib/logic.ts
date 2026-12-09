import type { SlotKey } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function minuteToLabel(minute: number): string {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

/** 하루의 시간 칸 시작 시각 목록 (분) */
export function slotMinutesOfDay(startMinute: number, endMinute: number, slotMinutes: number): number[] {
  const out: number[] = [];
  for (let m = startMinute; m + slotMinutes <= endMinute; m += slotMinutes) out.push(m);
  return out;
}

export function slotKey(date: string, minute: number): SlotKey {
  return `${date}T${minuteToLabel(minute)}`;
}

/** 모임의 모든 유효한 슬롯 키 */
export function allSlots(dates: string[], startMinute: number, endMinute: number, slotMinutes: number): SlotKey[] {
  const mins = slotMinutesOfDay(startMinute, endMinute, slotMinutes);
  return dates.flatMap((d) => mins.map((m) => slotKey(d, m)));
}

/** 슬롯별 가능한 사람 수 */
export function countBySlot(people: { slots: SlotKey[] }[]): Map<SlotKey, number> {
  const counts = new Map<SlotKey, number>();
  for (const p of people) for (const s of new Set(p.slots)) counts.set(s, (counts.get(s) ?? 0) + 1);
  return counts;
}

export interface TimeRange {
  date: string;
  startMinute: number;
  endMinute: number;
  count: number;
  names: string[];
}

/**
 * 같은 날, 이어지는 칸 중 같은 사람들이 가능한 구간을 묶어서
 * 인원이 많은 순 → 긴 순 → 빠른 순으로 정렬해 돌려준다.
 */
export function bestRanges(
  dates: string[],
  startMinute: number,
  endMinute: number,
  slotMinutes: number,
  people: { name: string; slots: SlotKey[] }[],
  limit = 3,
): TimeRange[] {
  const mins = slotMinutesOfDay(startMinute, endMinute, slotMinutes);
  const sets = people.map((p) => ({ name: p.name, slots: new Set(p.slots) }));
  const ranges: TimeRange[] = [];
  for (const date of dates) {
    let cur: TimeRange | null = null;
    for (const m of mins) {
      const key = slotKey(date, m);
      const names = sets.filter((p) => p.slots.has(key)).map((p) => p.name);
      const sig = names.join("\u0000");
      if (cur && names.length > 0 && cur.names.join("\u0000") === sig && cur.endMinute === m) {
        cur.endMinute = m + slotMinutes;
      } else {
        if (cur) ranges.push(cur);
        cur = names.length > 0 ? { date, startMinute: m, endMinute: m + slotMinutes, count: names.length, names } : null;
      }
    }
    if (cur) ranges.push(cur);
  }
  ranges.sort(
    (a, b) =>
      b.count - a.count ||
      b.endMinute - b.startMinute - (a.endMinute - a.startMinute) ||
      a.date.localeCompare(b.date) ||
      a.startMinute - b.startMinute,
  );
  return ranges.slice(0, limit);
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
