// Direct Google calls intentionally never use the workspace AI Gateway.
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
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
    {
      method: "POST",
      signal: AbortSignal.timeout(60000),
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
      }),
    },
  );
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
