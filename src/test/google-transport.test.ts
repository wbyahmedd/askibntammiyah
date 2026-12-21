import { afterEach, describe, expect, it, vi } from "vitest";
import { googleJson, GoogleResearchError } from "@/lib/google-ai.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("direct Google generation", () => {
  it("uses the available Google model and server-only key", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn().mockResolvedValue(
      Response.json({
        candidates: [{ content: { parts: [{ text: '{"queries":["الجهمية"]}' }] } }],
      }),
    );
    vi.stubGlobal("fetch", request);
    expect(await googleJson("Search the books", "Jahmiyyah", {})).toEqual({ queries: ["الجهمية"] });
    expect(request).toHaveBeenCalledWith(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
      expect.objectContaining({
        headers: { "content-type": "application/json", "x-goog-api-key": "test-key" },
      }),
    );
  });

  it("does not call a provider when the Google key is missing", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "");
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    await expect(googleJson("", "", {})).rejects.toMatchObject({ status: 401 });
    expect(request).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON rather than accepting an unchecked answer", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          candidates: [{ content: { parts: [{ text: "not JSON" }] } }],
        }),
      ),
    );
    await expect(googleJson("", "", {})).rejects.toBeInstanceOf(GoogleResearchError);
  });

  it.each(["MAX_TOKENS", "SAFETY"])("rejects generation ending with %s", async (finishReason) => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({
            candidates: [{ finishReason, content: { parts: [{ text: '{"content":"partial"}' }] } }],
          }),
        ),
    );
    await expect(googleJson("", "", {})).rejects.toMatchObject({ status: 502 });
  });
});
