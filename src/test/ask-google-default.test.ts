import { beforeEach, describe, expect, it, vi } from "vitest";
import { runResearch } from "@/lib/research.server";
import { Route } from "@/routes/api/ask";

vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@/lib/research.server", () => ({ runResearch: vi.fn() }));
vi.mock("@/lib/answer-cache.server", () => ({
  cacheKey: vi.fn(async () => "key"),
  readCachedAnswer: vi.fn(async () => null),
  storeAnswer: vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());

describe("single Google Ask assistant", () => {
  it("runs Google research without a mode selection", async () => {
    // The router mock exposes the raw server options for exercising the handler.
    const route = Route as unknown as {
      server: { handlers: { POST: (input: { request: Request }) => Promise<Response> } };
    };
    const response = await route.server.handlers.POST({ request: new Request("http://localhost/api/ask", {
      method: "POST",
      body: JSON.stringify({ question: "Who are the Jahmiyyah?", language: "en", history: [] }),
    }) });
    await response.text();
    expect(runResearch).toHaveBeenCalledOnce();
    expect(runResearch).toHaveBeenCalledWith(
      { question: "Who are the Jahmiyyah?", language: "en", history: [] },
      expect.any(Function),
    );
  });
});