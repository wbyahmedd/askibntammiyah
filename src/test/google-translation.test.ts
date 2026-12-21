import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleResearchError, googleJson } from "@/lib/google-ai.server";
import { translatePassage } from "@/lib/translation.server";

const mocks = vi.hoisted(() => ({
  cached: vi.fn(),
  page: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@/lib/google-ai.server", async (original) => ({
  ...(await original<typeof import("@/lib/google-ai.server")>()),
  googleJson: vi.fn(),
}));
vi.mock("@/lib/library.server", () => ({
  publicDb: () => ({
    from: (table: string) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: table === "passage_translations" ? mocks.cached : mocks.page,
      };
      return chain;
    },
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: () => ({ upsert: mocks.upsert }) },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cached.mockResolvedValue({ data: null, error: null });
  mocks.page.mockResolvedValue({ data: { content: "النص العربي\n________\nحاشية" }, error: null });
  mocks.upsert.mockResolvedValue({ error: null });
});

describe("Google library translations", () => {
  it.each([
    ["en", "English"],
    ["ur", "Urdu (in Urdu script)"],
    ["hi", "Hindi (in Devanagari script)"],
  ] as const)("translates and saves the full source in %s using Google", async (language, name) => {
    vi.mocked(googleJson).mockResolvedValueOnce({ content: " translated page " });
    expect(await translatePassage(7, language)).toEqual({
      ok: true,
      content: "translated page",
      saved: false,
    });
    expect(googleJson).toHaveBeenCalledWith(
      expect.stringContaining(`Target language: ${name}.`),
      "النص العربي\n________\nحاشية",
      expect.objectContaining({ required: ["content"] }),
    );
    expect(mocks.upsert).toHaveBeenCalledWith({
      passage_id: 7,
      language,
      content: "translated page",
    });
  });

  it("reuses saved translations without calling Google", async () => {
    mocks.cached.mockResolvedValueOnce({ data: { content: "Saved translation" }, error: null });
    expect(await translatePassage(7, "en")).toEqual({
      ok: true,
      content: "Saved translation",
      saved: true,
    });
    expect(googleJson).not.toHaveBeenCalled();
    expect(mocks.page).not.toHaveBeenCalled();
  });

  it.each([
    [429, "quota"],
    [403, "Google key"],
  ] as const)(
    "reports Google %s without saving or switching providers",
    async (status, message) => {
      vi.mocked(googleJson).mockRejectedValueOnce(new GoogleResearchError(status));
      expect(await translatePassage(7, "ur")).toEqual({
        ok: false,
        error: expect.stringContaining(message),
      });
      expect(googleJson).toHaveBeenCalledOnce();
      expect(mocks.upsert).not.toHaveBeenCalled();
    },
  );

  it.each([{ content: " " }, { content: 42 }, null])(
    "does not save invalid output %j",
    async (output) => {
      vi.mocked(googleJson).mockResolvedValueOnce(output);
      expect(await translatePassage(7, "hi")).toMatchObject({ ok: false });
      expect(mocks.upsert).not.toHaveBeenCalled();
    },
  );

  it("never silently truncates a long Arabic page", async () => {
    mocks.page.mockResolvedValueOnce({ data: { content: "ا".repeat(14001) }, error: null });
    expect(await translatePassage(7, "en")).toMatchObject({
      ok: false,
      error: expect.stringContaining("too long"),
    });
    expect(googleJson).not.toHaveBeenCalled();
  });
});
