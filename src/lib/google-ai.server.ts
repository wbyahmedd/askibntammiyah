// Direct Google calls intentionally never use the workspace AI Gateway.
const PRIMARY_MODEL = "gemini-3.1-flash-lite";
const BACKUP_MODEL = "gemini-3.5-flash-lite";

export class GoogleResearchError extends Error {
  constructor(public readonly status: number) {
    super("Google research request failed");
  }
}

export async function googleJson(
  instructions: string,
  input: string,
  schema: unknown,
): Promise<unknown> {
  const key = process.env["GOOGLE_API_KEY"];
  if (!key) throw new GoogleResearchError(401);
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: instructions }] },
    contents: [{ role: "user", parts: [{ text: input }] }],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
  });
  let response: Response | undefined;
  // Only explicit busy responses are replayed; network failures, incomplete
  // output and authorization errors may have different or ambiguous outcomes.
  for (let attempt = 0; attempt < 5; attempt++) {
    const model = attempt < 4 ? PRIMARY_MODEL : BACKUP_MODEL;
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: AbortSignal.timeout(60000),
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: payload,
      },
    );
    if (response.ok) break;
    if ((response.status !== 429 && response.status !== 503) || attempt === 4)
      throw new GoogleResearchError(response.status);
    const retryAfter = response.headers.get("retry-after");
    const seconds = retryAfter === null ? NaN : Number(retryAfter);
    const requestedMs = Number.isFinite(seconds)
      ? seconds * 1000
      : retryAfter
        ? Date.parse(retryAfter) - Date.now()
        : 0;
    // Do not retry early when the provider asks for a longer wait.
    if (requestedMs > 2000) throw new GoogleResearchError(response.status);
    await response.body?.cancel();
    await new Promise((resolve) =>
      setTimeout(resolve, Math.max(attempt === 0 ? 1000 : 2000, requestedMs || 0)),
    );
  }
  if (!response) throw new GoogleResearchError(502);
  if (!response.ok) throw new GoogleResearchError(response.status);
  const body = (await response.json()) as {
    candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
  };
  const finish = body.candidates?.[0]?.finishReason;
  // Never treat truncated or safety-blocked generation as a complete translation or answer.
  if (finish && finish !== "STOP") throw new GoogleResearchError(502);
  const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new GoogleResearchError(502);
  try {
    return JSON.parse(text);
  } catch {
    throw new GoogleResearchError(502);
  }
}
