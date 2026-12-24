import { describe, expect, it } from "vitest";
import { readingSegmentCount } from "@/lib/library-counts";

describe("printed pages and reading segments", () => {
  it("keeps later segments reachable when several share printed pages", () => {
    // Al-Musawwadah has 1,027 segments but only 575 distinct page references.
    expect(readingSegmentCount([{ pageCount: 1027 }])).toBe(1027);
  });
  it("counts every volume's segments for navigation", () => {
    expect(readingSegmentCount([{ pageCount: 4 }, { pageCount: 6 }])).toBe(10);
    expect(readingSegmentCount([])).toBe(0);
  });
});
