import { describe, expect, it } from "vitest";
import { getPurpose, isValidPurpose, PURPOSES } from "../purposes";

describe("모임 목적", () => {
  it("id가 겹치지 않고 각 목적에 검색어가 있는 탭이 있다", () => {
    expect(new Set(PURPOSES.map((p) => p.id)).size).toBe(PURPOSES.length);
    for (const p of PURPOSES) {
      expect(p.tabs.length).toBeGreaterThan(0);
      expect(new Set(p.tabs.map((t) => t.id)).size).toBe(p.tabs.length);
      for (const t of p.tabs) {
        const list = "categories" in t.query ? t.query.categories : t.query.keywords;
        expect(list.length).toBeGreaterThan(0);
      }
    }
  });
  it("모르는 목적은 친구 모임으로", () => {
    expect(getPurpose("nope").id).toBe("friends");
    expect(getPurpose(null).id).toBe("friends");
    expect(isValidPurpose("date")).toBe(true);
    expect(isValidPurpose("nope")).toBe(false);
  });
});
