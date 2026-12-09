import { describe, expect, it } from "vitest";
import { allSlots, bestRanges, countBySlot, dateLabel, isValidDate, midpoint, roundCoord, slotMinutesOfDay } from "../logic";

describe("slots", () => {
  it("하루 칸을 시작~끝 사이로 만든다", () => {
    expect(slotMinutesOfDay(600, 720, 60)).toEqual([600, 660]);
    expect(slotMinutesOfDay(600, 690, 30)).toEqual([600, 630, 660]);
  });
  it("모든 슬롯 키", () => {
    expect(allSlots(["2026-12-20"], 1080, 1200, 60)).toEqual(["2026-12-20T18:00", "2026-12-20T19:00"]);
  });
});

describe("겹치는 시간", () => {
  const people = [
    { name: "A", slots: ["2026-12-20T18:00", "2026-12-20T19:00", "2026-12-20T20:00"] },
    { name: "B", slots: ["2026-12-20T19:00", "2026-12-20T20:00", "2026-12-21T10:00"] },
    { name: "C", slots: ["2026-12-20T19:00", "2026-12-20T20:00"] },
  ];
  it("칸별 인원을 센다 (중복 칸은 한 번만)", () => {
    const c = countBySlot([...people, { name: "D", slots: ["2026-12-20T19:00", "2026-12-20T19:00"] }]);
    expect(c.get("2026-12-20T19:00")).toBe(4);
    expect(c.get("2026-12-20T18:00")).toBe(1);
  });
  it("같은 사람들이 이어서 되는 구간을 묶고 인원순으로 정렬한다", () => {
    const r = bestRanges(["2026-12-20", "2026-12-21"], 600, 1320, 60, people);
    expect(r[0]).toMatchObject({ date: "2026-12-20", startMinute: 1140, endMinute: 1260, count: 3, names: ["A", "B", "C"] });
    expect(r).toHaveLength(3);
    expect(r[1].count).toBe(1);
  });
  it("아무도 없으면 빈 배열", () => {
    expect(bestRanges(["2026-12-20"], 600, 720, 60, [])).toEqual([]);
  });
});

describe("중간지점", () => {
  it("좌표 평균", () => {
    expect(midpoint([{ lat: 37.5, lng: 127.0 }, { lat: 37.6, lng: 126.9 }])).toEqual({ lat: 37.55, lng: 126.95 });
    expect(midpoint([])).toBeNull();
  });
  it("좌표 뭉개기", () => {
    expect(roundCoord(37.566535, 3)).toBe(37.567);
    expect(roundCoord(126.977969, 2)).toBe(126.98);
  });
});

describe("날짜", () => {
  it("검증과 표시", () => {
    expect(isValidDate("2026-12-20")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("20261220")).toBe(false);
    expect(dateLabel("2026-12-20")).toBe("12/20(일)");
  });
});
