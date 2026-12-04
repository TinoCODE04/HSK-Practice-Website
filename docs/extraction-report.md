# PDF catalog extraction report

Snapshot: `hsk2026-pdf-1`, extracted 2026-12-04. This report describes the base PDF extraction output. Any later language-enrichment merge must report its own coverage separately.

## Delivered source catalog

`data/vocabulary.json` contains exactly 5,400 source-numbered entries. IDs are `v-0001` through `v-5400`, without deduplicating homographs, readings, or numeric sense labels. Unicode NFKC normalizes compatibility radicals and superscript sense numbers. Parenthesized grade extensions are parsed without changing the first/base level.

| Base level | New vocabulary | Cumulative vocabulary | Matched English PDF glosses |
|---|---:|---:|---:|
| 1 | 300 | 300 | 0 |
| 2 | 200 | 500 | 0 |
| 3 | 500 | 1,000 | 0 |
| 4 | 1,000 | 2,000 | 1,000 |
| 5 | 1,600 | 3,600 | 1,600 |
| 6 | 1,800 | 5,400 | 1,800 |

All 4,400 entries from the supplied English PDFs are matched by normalized word, reading, explicit sense marker, and POS when same-reading homographs require it. English PDF order is not assumed to match the syllabus. Each imported gloss has `enSource` with PDF page, printed page and English source row number; canonical `source` continues to point to the syllabus.

| Level | New readable characters | Cumulative readable | New writable characters | Cumulative writable |
|---|---:|---:|---:|---:|
| 1 | 246 | 246 | Included in combined 1-2 section | - |
| 2 | 125 | 371 | 100 (combined 1-2) | 100 |
| 3 | 284 | 655 | 150 | 250 |
| 4 | 441 | 1,096 | 150 | 400 |
| 5 | 431 | 1,527 | 150 | 550 |
| 6 | 413 | 1,940 | 150 | 700 |

`data/characters.json` has 2,640 records (1,940 read and 700 write). All 2,640 have pronunciation arrays and related vocabulary IDs. Word links come from the entire 5,400-entry catalog. Every one of the 1,940 distinct characters has dictionary pronunciation coverage; all distinct readings are retained rather than choosing one pronunciation for a polyphonic character. Dictionary readings include surname, uncommon and variant readings; their presence does not imply all are tested at the record's HSK level.

## Source verification

The unchanged source PDFs are recorded in `data/sources.json`, with SHA-256 file hashes and page counts: syllabus 317 pages; English level 4 47 pages; level 5 69 pages; level 6 77 pages. PDF page numbers are 1-based. Syllabus printed pages are PDF page minus 2; English printed pages are PDF page minus 1.

Fresh `pypdf` extraction was compared with cached text, ignoring surrounding whitespace: all 148 used syllabus pages (129 vocabulary pages, 14 readable-character pages, 5 writable-character pages) and all 193 pages of the three English PDFs matched. Shared pages are deliberately retained on both sides of these boundaries:

| Last old / first new row | PDF page | Printed page |
|---|---:|---:|
| 300 / 301 | 11 | 9 |
| 500 / 501 | 15 | 13 |
| 1,000 / 1,001 | 27 | 25 |
| 2,000 / 2,001 | 51 | 49 |
| 3,600 / 3,601 | 89 | 87 |
| 5,400 / 5,401 (stop at 5,400) | 132 | 130 |

## Explicit source corrections

- Eighteen English word cells extract the visually correct `口` as `又`. Corrections use a finite word allowlist and require the `kǒu` reading; valid `又` is not globally replaced. The records retain `english-font-extraction-corrected` issues.
- English level 5 row 683 on PDF page 31 is visibly malformed as `劳verb`; the unambiguous reading `láodòng` and gloss are attached to syllabus `劳动` with `english-source-typo-corrected`.
- Syllabus row 1,804 `线上` visibly prints `xiàshàng` on PDF page 46 / printed page 44. The learning field is corrected to `xiànshàng`, corroborated by the English PDF. Original `sourcePinyin: "xiàshàng"` and `source-pinyin-conflict` remain in the record.
- English level 6 contains malformed translations caused by replacing English `verb` inside a word with `动`: `得了` and `所2` contain `动 s`, and `口头` contains `动 al`. These three narrow corrections restore `verbs` / `verbal`, preserve `sourceEnglish`, and add `english-source-gloss-corrected`. The `口头` error was visually checked on PDF page 35.
- Fifty-three vocabulary rows have no POS in the syllabus (levels 1-6: 6, 4, 6, 6, 12, 19). These source omissions stay empty.

## Pronunciation attribution

Supplemental character pronunciations come from [CC-CEDICT contributors, distributed by MDBG](https://www.mdbg.net/chinese/dictionary?lang=en&page=cc-cedict), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The downloaded snapshot's SHA-256 and retrieval timestamp appear in `sources.json`. Modifications: select the 1,940 source characters, deduplicate readings ignoring capitalization, and convert tone numbers to marks. Original tone-number readings remain in each record's `pinyinSource.sourcePinyin`. This derived pronunciation data is shared under CC BY-SA 4.0. The supplied PDFs do not state a redistribution license; their local-source provenance is recorded separately.

## Exact base-extraction gaps

| Field | Filled / 5,400 | Missing |
|---|---:|---:|
| English meaning | 4,400 | 1,000: `v-0001` through `v-1000` |
| Chinese explanation | 0 | 5,400 |
| Thai explanation | 0 | 5,400 |
| At least three contextual examples, each with Chinese/English/Thai | 0 | 5,400 |
| Collocations | 0 | 5,400 |
| Topic tags | 0 | 5,400 |
| Grammar links | 0 | 5,400 |
| Related vocabulary/sense links on vocabulary entries | 0 | 5,400 |

Examples remain empty arrays. Empty language fields are empty strings. No template sentences or guessed translations count as coverage. Character pronunciations and word links are complete for the imported character records; no character-specific contextual examples are claimed. The base extractor does not import grammar, exam guides, questions, audio, images, Thai definitions or Chinese definitions.

## Reproduction and checks

Run `python scripts/extract_sources.py` using Python 3.11+ and `pypdf`. No extra Python packages are required. It uses the existing supplied page caches, or reads the original PDFs if a cache is absent. Retained CC-CEDICT tone-number data in `characters.json` permits offline regeneration; `--refresh-character-dictionary` downloads a fresh official dictionary snapshot. An initial run without retained pronunciation data needs that download.

Run `python -m unittest discover -s tests -p test_extraction.py`. Seventeen regression tests cover exact counts, all source IDs, shared boundary pages, multiple grade brackets, missing POS, wrapped/merged lines, NFKC sense markers, same-reading senses, different readings, optional forms, source corrections, all 4,400 English matches, and polyphonic dictionary readings. Initial extraction tests were run RED before implementation; bug and pronunciation tests likewise failed before their fixes. Final tests pass.
