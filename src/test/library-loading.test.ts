import { describe, expect, it, vi } from "vitest";
import { fetchFeaturedQuotes, fetchPage, searchLibrary } from "@/lib/library.server";
import { FEATURED_QUOTES } from "@/lib/quotes";

function mockDb(rows: object[] = []) {
  const chain = Object.assign(Promise.resolve({ data: rows, error: null }), {
    select: vi.fn(),
    order: vi.fn(),
    eq: vi.fn(),
    limit: vi.fn(),
    or: vi.fn(),
  });
  for (const method of [chain.select, chain.order, chain.eq, chain.limit, chain.or]) {
    method.mockReturnValue(chain);
  }
  const from = vi.fn(() => chain);
  const rpc = vi.fn(async () => ({ data: [], error: null }));
  return { db: { from, rpc } as unknown as Parameters<typeof fetchPage>[0], from, rpc, chain };
}

describe("bounded library loading", () => {
  it("reuses request-local book metadata when reading a page", async () => {
    const { db, from } = mockDb();
    await fetchPage(db, { bookId: "al-wasitiyyah", seq: 1 }, Promise.resolve([]));
    expect(from.mock.calls).toEqual([["passages"]]);
  });

  it("returns the book filter list with search without an extra read", async () => {
    const { db, from, rpc } = mockDb();
    const result = await searchLibrary(db, { q: "شد الرحال", mode: "phrase" });
    expect(result.books).toEqual([]);
    expect(from.mock.calls).toEqual([["books"]]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("batches quotation pages and still drops unverified wording", async () => {
    const spec = FEATURED_QUOTES[0]!;
    const { db, from, chain } = mockDb([
      {
        id: 1,
        book_id: spec.bookId,
        volume: spec.volume,
        page: spec.page,
        seq: 1,
        section: null,
        content: "نص مختلف لا يحتوي على الاقتباس",
      },
    ]);
    expect(await fetchFeaturedQuotes(db)).toEqual([]);
    expect(from.mock.calls).toEqual([["books"], ["passages"]]);
    expect(chain.or).toHaveBeenCalledTimes(1);
    expect(chain.or.mock.calls[0]?.[0]).toContain(`book_id.eq.${spec.bookId}`);
  });
});
