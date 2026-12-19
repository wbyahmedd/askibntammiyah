import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  fetchBooks,
  fetchFeaturedQuotes,
  fetchPage,
  fetchVolumes,
  publicDb,
  searchLibrary,
  verifyQuotation,
} from "./library.server";
import { translatePassage } from "./translation.server";

export const listBooks = createServerFn({ method: "GET" }).handler(async () => {
  return fetchBooks(publicDb());
});

export const listFeaturedQuotes = createServerFn({ method: "GET" }).handler(async () => {
  return fetchFeaturedQuotes(publicDb());
});

export const getBookPage = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        bookId: z.string().min(1).max(80),
        seq: z.number().int().min(1).optional(),
        volume: z.number().int().min(0).optional(),
        page: z.number().int().min(0).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const db = publicDb();
    const where: { bookId: string; seq?: number; volume?: number; page?: number } = {
      bookId: data.bookId,
    };
    if (data.seq !== undefined) where.seq = data.seq;
    if (data.volume !== undefined) where.volume = data.volume;
    if (data.page !== undefined) where.page = data.page;
    const booksPromise = fetchBooks(db);
    const [books, volumes, page] = await Promise.all([
      booksPromise,
      fetchVolumes(db, data.bookId),
      fetchPage(db, where, booksPromise),
    ]);
    const book = books.find((b) => b.id === data.bookId) ?? null;
    return { book, volumes, page };
  });

export const searchPassages = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        q: z.string().min(1).max(600),
        mode: z.enum(["phrase", "all", "any"]),
        book: z.string().max(80).optional(),
        offset: z.number().int().min(0).max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    try {
      const input: Parameters<typeof searchLibrary>[1] = { q: data.q, mode: data.mode };
      if (data.book) input.book = data.book;
      if (data.offset !== undefined) input.offset = data.offset;
      const res = await searchLibrary(publicDb(), input);
      return { ...res, error: null as string | null };
    } catch (e) {
      console.error("search failed", e);
      return {
        books: [],
        hits: [],
        hasMore: false,
        error: "The search could not be completed. Please try again.",
      };
    }
  });

export const checkQuotation = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ quote: z.string().min(1).max(3000) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const res = await verifyQuotation(publicDb(), data.quote);
      return { ...res, error: null as string | null };
    } catch (e) {
      console.error("verify failed", e);
      return {
        status: "not_found" as const,
        matches: [],
        error: "The check could not be completed. Please try again.",
      };
    }
  });

export const getPageTranslation = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        passageId: z.number().int().min(1),
        language: z.enum(["en", "ur", "hi"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => translatePassage(data.passageId, data.language));
