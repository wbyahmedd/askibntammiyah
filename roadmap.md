# Roadmap

- [x] Correct Library counts using distinct printed-page references and preserve navigation through every text segment; browser checks and 58 tests passed
- [x] Audit all 119 recorded source editions; restore 45 missing page records and two truncated pages; verify all repairs and volume coverage
- [ ] Verify completeness against physical editions, including omitted front matter and index volumes — requires complete verified source editions or scans, not invented gap-fill text

- [x] Add three short Google busy retries, then one Google-key backup attempt for questions and translations; retry-limit tests passed and backup Gemini structured generation succeeded

- [x] Improve both Google flows: bounded related-subject search, safe source labels and complete long-page translation; 46 tests passed; browser checked current/next Urdu pages and a real question returning related passages without claiming direct evidence

- [x] Switch new library translations to Google AI; all 36 tests pass, including language support, saved copies and safe quota failures; Hindi reading checked in browser

- [x] Keep Google as the only Ask assistant, named IBN TAMMIYAH; retain safe library fallback without workspace-billed generation
- [x] Verify a Google-generated answer — browser generated an answer about Jahmiyyah with an exact stored-page quotation and reference; 25 tests passed
- [x] Withhold unsupported answers and reject separated editorial notes during quotation verification

- [x] Google book-based answers without Lovable AI credit charges; library search remains an availability fallback

- [x] Library of 119 books (60,484 pages) loaded with volume and page for every page
- [x] Research assistant with checked quotations
- [x] Library, quotation search, topics, verification, compare, history, optional sign-in
- [ ] Meaning-based (embedding) search across all pages — waits on the user's go-ahead (cost and storage)
- [ ] Scanned page images — no source available yet
- [ ] Urdu interface labels (answers already available in Urdu)
- [x] Admin panel for logo and background pictures; email sign-in; saved answers for repeated questions
- [x] Google Search Console: site verified and sitemap submitted
- [x] SEO review fixes: clearer homepage heading and sharing title, sitemap named in robots file, verified quotes page
- [x] Homepage loading: prioritized banner, lightweight logo, parallel picture serving
- [ ] Confirm the homepage's published LCP improvement — needs new visitor readings after publishing
- [x] Reduce duplicate library/search reads and batch featured quotation reads
- [x] Restore and verify loading — Cloud healthy; live homepage and five simultaneous preview page visits passed
- [x] Increase Cloud capacity from Tiny to Mini and cache public library reads with HTTP caching
- [ ] Verify sustained high-traffic capacity — needs production traffic measurements; no check can guarantee unlimited visitors
