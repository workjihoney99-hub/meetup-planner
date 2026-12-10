import { describe, expect, it } from "vitest";
import { bestDates, countByDate, dateLabel, distanceKm, isValidDate, isValidMonth, midpoint, monthDates, recommendHotspots, roundCoord } from "../logic";
import { HOTSPOTS } from "../hotspots";

describe("월과 날짜", () => {
  it("그 달의 모든 날짜", () => {
    expect(monthDates("2026-12")).toHaveLength(31);
    expect(monthDates("2027-02")).toHaveLength(28);
    expect(monthDates("2028-02").at(-1)).toBe("2028-02-29");
  });
  it("월 형식 검증", () => {
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-13")).toBe(false);
    expect(isValidMonth("2026-1")).toBe(false);
  });
  it("날짜 검증과 표시", () => {
    expect(isValidDate("2026-12-20")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(dateLabel("2026-12-20")).toBe("12/20(일)");
  });
});

describe("겹치는 날짜", () => {
  const people = [
    { name: "A", slots: ["2026-12-19", "2026-12-20"] },
    { name: "B", slots: ["2026-12-20", "2026-12-26"] },
    { name: "C", slots: ["2026-12-20", "2026-12-26"] },
  ];
  it("날짜별 인원 (중복은 한 번만)", () => {
    const c = countByDate([...people, { name: "D", slots: ["2026-12-20", "2026-12-20"] }]);
    expect(c.get("2026-12-20")).toBe(4);
  });
  it("많은 사람 순, 같으면 빠른 날짜 순", () => {
    const r = bestDates(monthDates("2026-12"), people);
    expect(r.map((x) => [x.date, x.count])).toEqual([["2026-12-20", 3], ["2026-12-26", 2], ["2026-12-19", 1]]);
    expect(r[0].names).toEqual(["A", "B", "C"]);
  });
  it("아무도 없으면 빈 배열", () => {
    expect(bestDates(monthDates("2026-12"), [])).toEqual([]);
  });
});

describe("위치", () => {
  it("좌표 평균과 뭉개기", () => {
    expect(midpoint([{ lat: 37.5, lng: 127.0 }, { lat: 37.6, lng: 126.9 }])).toEqual({ lat: 37.55, lng: 126.95 });
    expect(midpoint([])).toBeNull();
    expect(roundCoord(37.566535, 3)).toBe(37.567);
  });
  it("직선거리: 서울시청~강남역 약 9km", () => {
    const d = distanceKm({ lat: 37.5665, lng: 126.978 }, { lat: 37.4979, lng: 127.0276 });
    expect(d).toBeGreaterThan(8);
    expect(d).toBeLessThan(10);
  });
  it("핫플 추천: 합정과 성수 사이면 가운데 번화가가 1등", () => {
    const people = [{ lat: 37.5495, lng: 126.9137 }, { lat: 37.5446, lng: 127.0559 }];
    const r = recommendHotspots(people, HOTSPOTS);
    expect(r).toHaveLength(3);
    // 두 사람 사이 거리는 약 12.5km이므로 공평한 곳은 가장 먼 사람이 7km 안쪽
    expect(r[0].maxKm).toBeLessThan(7);
    expect(["명동", "을지로", "종로·익선동", "용산·용리단길", "이태원·한남", "왕십리", "서촌·광화문"]).toContain(r[0].name);
    expect(r[0].maxKm).toBeLessThanOrEqual(r[1].maxKm);
  });
  it("출발지가 없으면 추천 없음", () => {
    expect(recommendHotspots([], HOTSPOTS)).toEqual([]);
  });
});

import { periodLabel, rangeDates, monthsOf } from "../logic";
describe("약속 기간", () => {
  it("시작~끝 날짜 (달·해 넘김 포함)", () => {
    const d = rangeDates("2026-12-30", "2027-01-02");
    expect(d).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(rangeDates("2026-12-05", "2026-12-01")).toEqual([]);
    expect(monthsOf(d)).toEqual(["2026-12", "2027-01"]);
  });
  it("기간 이름", () => {
    expect(periodLabel(monthDates("2026-12"))).toBe("12월");
    expect(periodLabel(rangeDates("2026-12-15", "2026-12-31"))).toBe("12월 15일~31일");
    expect(periodLabel(rangeDates("2026-12-01", "2027-02-28"))).toBe("12월~2월");
    expect(periodLabel(rangeDates("2026-12-15", "2027-01-10"))).toBe("12월 15일~1월 10일");
  });
});
