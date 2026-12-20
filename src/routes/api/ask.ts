import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { runResearch } from "@/lib/research.server";
import { runLibraryResearch } from "@/lib/library-research.server";
import { cacheKey, readCachedAnswer, storeAnswer } from "@/lib/answer-cache.server";
import type { AskEvent, ResearchAnswer } from "@/lib/research-types";

const Body = z.object({
  mode: z.enum(["library", "ai"]).default("library"),
  question: z.string().trim().min(3).max(1500),
  language: z.enum(["en", "ur", "ar"]),
  history: z
    .array(z.object({ question: z.string().max(1500), answer: z.string().max(4000) }))
    .max(6),
});

// Streams one JSON event per line: progress first, then the checked answer.
export const Route = createFileRoute("/api/ask")({
  staticData: { sitemap: false },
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
            if (body.mode === "library") {
              await runLibraryResearch(body, emit);
              controller.close();
              return;
            }
            // A first question (no earlier turns) that was answered before costs no AI credits.
            const key =
              body.history.length === 0 ? await cacheKey(body.question, body.language) : null;
            const cached = key ? await readCachedAnswer(key) : null;
            if (cached) {
              emit({ type: "result", answer: cached });
            } else {
              let fresh: ResearchAnswer | null = null;
              await runResearch(body, (e) => {
                if (e.type === "result") fresh = e.answer;
                emit(e);
              });
              if (key && fresh) await storeAnswer(key, body.question, fresh);
            }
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
