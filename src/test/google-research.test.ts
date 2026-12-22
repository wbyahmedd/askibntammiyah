import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleResearchError, googleJson } from "@/lib/google-ai.server";
import { runResearch } from "@/lib/research.server";
import { runLibraryResearch } from "@/lib/library-research.server";
import type { AskEvent } from "@/lib/research-types";

vi.mock("@/lib/google-ai.server", async (original) => ({
  ...(await original<typeof import("@/lib/google-ai.server")>()),
  googleJson: vi.fn(),
}));
vi.mock("@/lib/library-research.server", () => ({ runLibraryResearch: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

describe("Google research recovery", () => {
  it("uses library search when Google's quota runs out", async () => {
    vi.mocked(googleJson).mockRejectedValueOnce(new GoogleResearchError(429));
    await runResearch({ question: "التوسل", language: "en", history: [] }, vi.fn());
    expect(runLibraryResearch).toHaveBeenCalledOnce();
    expect(googleJson).toHaveBeenCalledOnce();
  });
  it("uses library search when Google is unavailable", async () => {
    vi.mocked(googleJson).mockRejectedValueOnce(new GoogleResearchError(503));
    await runResearch({ question: "التوسل", language: "en", history: [] }, vi.fn());
    expect(runLibraryResearch).toHaveBeenCalledOnce();
  });
  it("reports authorization failure without switching to a billed provider", async () => {
    vi.mocked(googleJson).mockRejectedValueOnce(new GoogleResearchError(403));
    const events: AskEvent[] = [];
    await runResearch({ question: "التوسل", language: "en", history: [] }, (e) => events.push(e));
    expect(runLibraryResearch).not.toHaveBeenCalled();
    expect(events).toContainEqual(
      expect.objectContaining({ type: "error", message: expect.stringContaining("service key") }),
    );
  });
});
