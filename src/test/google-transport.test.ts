import { afterEach, describe, expect, it, vi } from "vitest";
import { googleJson, GoogleResearchError } from "@/lib/google-ai.server";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("direct Google generation", () => {
  it("retries three times with short waits then uses the backup with the same key and payload", async () => {
    vi.useFakeTimers();
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn().mockImplementation(async () => new Response("busy", { status: 503 }));
    request.mockImplementationOnce(async () => new Response("busy", { status: 503 }));
    vi.stubGlobal("fetch", request);
    const result = googleJson("instructions", "source", {});
    await vi.advanceTimersByTimeAsync(999);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(request).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(2000);
    expect(request).toHaveBeenCalledTimes(4);
    request.mockImplementationOnce(async () =>
      Response.json({
        candidates: [{ content: { parts: [{ text: '{"content":"translated"}' }] } }],
      }),
    );
    await vi.advanceTimersByTimeAsync(2000);
    expect(await result).toEqual({ content: "translated" });
    expect(request).toHaveBeenCalledTimes(5);
    const calls = request.mock.calls as unknown as [string, RequestInit][];
    expect(calls.slice(0, 4).every(([url]) => url.includes("gemini-3.1-flash-lite:"))).toBe(true);
    expect(calls[4]?.[0]).toContain("gemini-3.5-flash-lite:");
    expect(calls.every(([, options]) => JSON.stringify(options.headers).includes("test-key"))).toBe(
      true,
    );
    expect(new Set(calls.map(([, options]) => options.body)).size).toBe(1);
  });

  it("stops after the backup also reports busy", async () => {
    vi.useFakeTimers();
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn(async () => new Response("busy", { status: 429 }));
    vi.stubGlobal("fetch", request);
    const result = expect(googleJson("", "", {})).rejects.toMatchObject({ status: 429 });
    await vi.runAllTimersAsync();
    await result;
    expect(request).toHaveBeenCalledTimes(5);
  });

  it.each([400, 401, 403, 500])("does not replay non-busy HTTP %s", async (status) => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn(async () => new Response("failed", { status }));
    vi.stubGlobal("fetch", request);
    await expect(googleJson("", "", {})).rejects.toMatchObject({ status });
    expect(request).toHaveBeenCalledOnce();
  });

  it("honors a longer Retry-After without making early retries or a backup call", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn(
      async () => new Response("busy", { status: 429, headers: { "Retry-After": "60" } }),
    );
    vi.stubGlobal("fetch", request);
    await expect(googleJson("", "", {})).rejects.toMatchObject({ status: 429 });
    expect(request).toHaveBeenCalledOnce();
  });

  it("does not replay an ambiguous network failure", async () => {
    vi.stubEnv("GOOGLE_API_KEY", "test-key");
    const request = vi.fn().mockRejectedValue(new TypeError("network"));
    vi.stubGlobal("fetch", request);
    await expect(googleJson("", "", {})).rejects.toBeInstanceOf(TypeError);
    expect(request).toHaveBeenCalledOnce();
  });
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
      vi.fn().mockResolvedValue(
        Response.json({
          candidates: [{ finishReason, content: { parts: [{ text: '{"content":"partial"}' }] } }],
        }),
      ),
    );
    await expect(googleJson("", "", {})).rejects.toMatchObject({ status: 502 });
  });
});
