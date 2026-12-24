<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## Project rules

- Optional research AI uses direct Google Gemini calls in `google-ai.server.ts` with `GOOGLE_API_KEY`; never silently fall back to workspace-billed models. Why: the owner wants research generation to avoid Lovable AI credits.

- Quotations: Arabic shown as a quotation is always cut from the stored page text (`findSpan` in `src/lib/arabic.ts`), never taken from model output; book, volume and page come from the `passages`/`books` rows. Why: the model must not be able to fabricate a quote or reference.
- `normalizeAr` in `src/lib/arabic.ts` mirrors the SQL function `public.normalize_ar`; change both together. Why: search queries and the stored index must fold text identically.
- Retrieval is Postgres full-text search via `public.search_passages` (candidates capped before ranking). Why: common Arabic words otherwise make ranking take many seconds.
- The assistant runs through `src/routes/api/ask.ts` (NDJSON progress stream) and `src/lib/research.server.ts` (plan queries, retrieve, answer, verify). Why: answers take long enough to need visible progress.
- Ask requests use direct Google research by default; `src/lib/library-research.server.ts` is only an availability fallback and library results never enter the verified-answer cache. Why: the owner wants a single working Google assistant without misrepresenting search matches as scholarly answers.
- Pages read first-screen data with `Route.useLoaderData()` (loader calls `ensureQueryData`). Why: the query cache is not sent to the browser, so `useSuspenseQuery` refetched and blanked the page after load.
- Book texts come from the OpenITI corpus (Shamela editions); `books` and `passages` are read-only to visitors and loaded by import, not by the app.
- Book page counts use distinct `(volume, page)` references; reading navigation uses `book_volumes` segment totals. Why: one printed page can contain several separately stored source segments.
- Admin rights live in `public.user_roles` and are checked with `has_role()` in RLS; the owner's email gets the role from the `grant_owner_admin` trigger once confirmed. Why: client-side admin checks only decide what to show.
- Uploaded logo and backgrounds sit in the private `site-assets` bucket, readable in storage by admins only; `src/routes/api/site-asset/$.ts` serves a file with the service client only when a `site_settings` row names it, and `site_settings` is publicly readable only for the known picture keys. Why: the workspace blocks public buckets and visitors must not reach storage directly.
- A first question with no earlier turns is answered from `answer_cache` when present (`src/lib/answer-cache.server.ts`); only answers with a checked quotation are stored. Why: repeated questions should not spend AI credits.
- Book pages are translated on first request and saved in `passage_translations` (`src/lib/translation.server.ts`); Arabic stays the stored source and translations are always labelled as AI-made. Why: translating the whole library upfront would cost far more than readers ever open.
- New book translations use the existing direct Google helper and owner key, with no workspace-billed fallback; reuse saved translations. Why: the owner wants library translations to avoid Lovable AI credits too.
- Google transport retries only explicit busy responses three times, then tries one discovered backup Gemini model with the same key; respect Retry-After and never replay ambiguous failures. Why: both research and translation need bounded Google-only overload recovery.
- Public library GET functions use HTTP `Cache-Control`; account, admin and settings reads stay uncached, and no cross-request in-memory cache is used. Why: repeat public reads need less database work without leaking private data or relying on stateful workers.
