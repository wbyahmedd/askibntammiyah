import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { cacheKey } from "@/lib/answer-cache.server";

afterEach(() => vi.unstubAllGlobals());

it("does not reuse the old brief-answer cache and still reuses repeated questions", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const oldBytes = new TextEncoder().encode("en|what is faith");
  const oldDigest = await webcrypto.subtle.digest("SHA-256", oldBytes);
  const oldKey = [...new Uint8Array(oldDigest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const key = await cacheKey("What is faith?", "en");
  expect(key).not.toBe(oldKey);
  expect(await cacheKey("what is faith", "en")).toBe(key);
  expect(await cacheKey("What is faith?", "ur")).not.toBe(key);
});
