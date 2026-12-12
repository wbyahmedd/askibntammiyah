import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { runResearch } from "@/lib/research.server";
import type { AskEvent } from "@/lib/research-types";

const Body = z.object({
  question: z.string().trim().min(3).max(1500),
  language: z.enum(["en", "ur", "ar"]),
  history: z
    .array(z.object({ question: z.string().max(1500), answer: z.string().max(4000) }))
    .max(6),
});

// Streams one JSON event per line: progress first, then the checked answer.
export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: z.infer<typeof Body>;
        try {
          body = Body.parse(await request.json());
        } catch {
          return Response.json({ error: "Invalid question" }, { status: 400 });
        }
        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const emit = (e: AskEvent) =>
              controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
            await runResearch(body, emit);
            controller.close();
          },
        });
        return new Response(stream, {
          headers: {
            "content-type": "application/x-ndjson; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
