# Library integrity audit

## Verified result

- Compared all 119 recorded OpenITI source editions with stored page-reference and Arabic-letter fingerprints.
- No source-listed volume was absent from its stored book.
- Restored 45 source-confirmed page records and two truncated pages in Al-Istiqamah.
- All 47 repairs matched the resulting stored text exactly.
- Library totals: 119 books, 214 available volumes, 59,586 distinct volume-and-page references and 60,529 reading segments.
- No sequence gaps, duplicate sequence numbers or incorrect book counts remained.
- Browser checks confirmed totals, Al-Musawwadah navigation beyond its 575 distinct page references, and restored Al-Hamawiyyah page 187. All 58 tests passed.

## Method and limits

Sources were the exact editions named by `books.source_uri` in OpenITI/0750AH. Fingerprints remove punctuation, formatting and non-Arabic letters for comparison; they are a coverage check, not scholarly proofreading or verification against scans.

One printed page can have several separate source segments. These remain individually readable and retain their existing passage identifiers. Book counts now count distinct `(volume, page)` references, while navigation uses segment totals.

One hundred books had identical source/stored page and Arabic-letter fingerprints before repairs. Nineteen had differences requiring review. Besides the repaired omissions, remaining differences concern front matter, labels/non-Arabic records, or source page-boundary changes. Existing text and references were preserved rather than replaced indiscriminately. Complete character-for-character agreement is not claimed.

Missing printed page numbers are not automatically missing text: source editions may omit blank pages, indexes or front matter, use non-contiguous pagination, or contain extracts from larger collections. The stored Majmu' al-Fatawa source ends at volume 35; this audit cannot supply absent printed index volumes without a verified source. No fabricated pages or volumes were added.

Completeness relative to every physical printing requires complete verified scans or digital editions, including front matter and index volumes. This audit verifies and repairs the available recorded corpus, not all printings or all works attributed to the author.