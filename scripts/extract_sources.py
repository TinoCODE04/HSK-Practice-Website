"""Reproducible, source-numbered import of the user's HSK 2026 PDFs.

Run with Python 3.11+ (pypdf is needed only when regenerating page caches):
    python scripts/extract_sources.py
The original PDFs are opened read-only. Missing study enrichment remains empty.
"""
from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CACHE = ROOT.parent / "tmp/pdfs"
CATALOG_VERSION = "hsk2026-pdf-1"
SYLLABUS_ID = "hsk-2026-syllabus"
PDFS = {
    SYLLABUS_ID: Path("D:/HSK HSKK/新版HSK考试大纲（词汇、汉字、语法）.pdf"),
    "mandarinbean-level4": Path("D:/Document&Desktop/Documents/HSK5/New-HSK-Vocabulary-Level-4.pdf"),
    "mandarinbean-level5": Path("D:/Downloads/New-HSK-Vocabulary-Level-5.pdf"),
    "mandarinbean-level6": Path("D:/Document&Desktop/Documents/HSK5/New-HSK-Vocabulary-L6.pdf"),
}
ROW_START = re.compile(r"(?<!\d)(\d{1,5})\s+([1-9](?:-[1-9])?(?:\([1-9](?:-[1-9])?\))*)\s+")
LATIN = r"A-Za-z\u00c0-\u024f\u1e00-\u1eff"
ENGLISH_POS = (
    "proper noun", "auxiliary verb", "auxiliary", "modal verb", "separable verb", "prefix", "suffix",
    "interjection", "preposition", "conjunction", "classifier", "onomatopoeia",
    "adjective", "adverb", "pronoun", "numeral", "particle", "phrase", "noun", "verb",
)
POS_PATTERN = "(?:" + "|".join(ENGLISH_POS) + r"|名|动|形|副|代|数|量|介|连|助|叹|拟声|前缀|后缀)"


def normalize(value: str) -> str:
    return unicodedata.normalize("NFKC", value).replace("\u00a0", " ")


def clean_syllabus_page(text: str) -> str:
    text = normalize(text).split("汉考国际", 1)[0]
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    while lines and lines[-1].isdigit():
        lines.pop()
    return "\n".join(line for line in lines if not line.startswith("序号 等级"))


def parse_syllabus_row(raw: str, pdf_page: int) -> dict:
    raw = normalize(raw).strip()
    start = ROW_START.match(raw)
    if not start:
        raise ValueError(f"Cannot parse syllabus row on PDF page {pdf_page}: {raw!r}")
    number, grade = start.groups()
    tail = raw[start.end():].strip()
    word, tail = tail.split(maxsplit=1)
    # Every source pinyin uses Latin letters; POS starts with a Han character.
    # Newlines inside a wrapped POS cell are removed without adding spaces.
    split = re.search(r"\s+(?=[\u3400-\u9fff(])", tail)
    if split:
        pinyin = " ".join(tail[:split.start()].split())
        pos = re.sub(r"\s+", "", tail[split.end():])
    else:
        pinyin, pos = " ".join(tail.split()), ""
    level = int(grade[0])
    row = {
        "id": f"v-{int(number):04d}", "sourceNumber": int(number), "level": level,
        "word": word, "pinyin": pinyin, "pos": pos,
        "zh": "", "en": "", "th": "", "topic": "", "collocations": [],
        "examples": [], "grammarIds": [], "relatedIds": [],
        "source": {"id": SYLLABUS_ID, "pdfPage": pdf_page, "printedPage": pdf_page - 2},
        "quality": {"status": "source-only", "issues": ["missing-zh", "missing-en", "missing-th", "missing-contextual-examples"]},
    }
    if int(number) == 1804 and word == "线上" and pinyin == "xiàshàng":
        row["sourcePinyin"], row["pinyin"] = pinyin, "xiànshàng"
        row["quality"]["issues"].append("source-pinyin-conflict")
    return row


def extract_vocabulary(pages: dict[str, str]) -> list[dict]:
    rows = []
    for page, text in sorted(pages.items(), key=lambda item: int(item[0])):
        # Vocabulary ends before the character and grammar tables.
        if int(page) > 132:
            continue
        text = clean_syllabus_page(text)
        matches = list(ROW_START.finditer(text))
        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
            if int(match.group(1)) > 5400:
                continue
            row = parse_syllabus_row(text[match.start():end], int(page))
            if row["level"] <= 6:
                rows.append(row)
    rows.sort(key=lambda row: row["sourceNumber"])
    return rows


def reading_key(value: str) -> str:
    """Keep tones and readings distinct; remove only typographic separators."""
    return re.sub(r"[\s'’‘\-·]", "", normalize(value)).casefold()


def word_key(value: str) -> str:
    # English lists omit the numeric sense labels, which stay in canonical words.
    return re.sub(r"[0-9]", "", normalize(value))


def optional_forms(value: str) -> set[str]:
    value = normalize(value)
    result = {value}
    match = re.search(r"\(([^()]+)\)", value)
    if match:
        result |= optional_forms(value[:match.start()] + match.group(1) + value[match.end():])
        result |= optional_forms(value[:match.start()] + value[match.end():])
    return result


FONT_WORD_CORRECTIONS = {"人又": "人口", "又味": "口味", "又袋": "口袋", "进又": "进口",
                         "出又": "出口", "又": "口", "又语": "口语", "入又": "入口",
                         "十字路又": "十字路口", "窗又": "窗口", "港又": "港口",
                         "可又": "可口", "又感": "口感", "又号": "口号", "又腔": "口腔",
                         "又头": "口头", "伤又": "伤口", "胃又": "胃口", "一又气": "一口气"}


def parse_english_pages(pages: dict[str, str], level: int, canonical_readings: dict | None = None) -> list[dict]:
    entries = []
    for page, text in sorted(pages.items(), key=lambda item: int(item[0])):
        text = normalize(text).split("MandarinBean.com", 1)[0]
        # Anchoring to line starts excludes numbers embedded in translations.
        matches = list(re.finditer(r"(?m)^[ \t]*(\d{1,4})[ \t]+([^\s]+)[ \t]+", text))
        for i, match in enumerate(matches):
            end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
            rest = " ".join(text[match.end():end].split())
            word = match.group(2)
            issues = []
            # A superscript sense label can extract as a separate token.
            sense = re.match(r"([1-9])\s+", rest)
            if sense:
                word += sense.group(1)
                rest = rest[sense.end():]
            if word in FONT_WORD_CORRECTIONS and "kǒu" in rest:
                word = FONT_WORD_CORRECTIONS[word]
                issues.append("english-font-extraction-corrected")
            # Visually verified source typo on L5 PDF p31: the word cell says
            # 劳verb, followed by the unambiguous reading láodòng and gloss.
            if level == 5 and int(match.group(1)) == 683 and word == "劳" and rest.startswith("verb láodòng "):
                word, rest = "劳动", rest.removeprefix("verb ")
                issues.append("english-source-typo-corrected")
            known = (canonical_readings or {}).get(word_key(word), [])
            boundaries = [j for j in range(1, len(rest)) if (rest[j].isspace() or "\u3400" <= rest[j] <= "\u9fff")
                          and any(reading_key(rest[:j]) == reading_key(p) for p in known)]
            if boundaries:
                boundary = max(boundaries)
                pinyin, after = rest[:boundary], rest[boundary:].strip()
            else:
                start_pos = re.search(r"(?<![A-Za-z])" + POS_PATTERN + r"(?=\b|[、,( ])", rest)
                if start_pos is None:
                    # A source phrase without POS: accented pinyin tokens end
                    # before the English gloss. Canonical matches take priority.
                    tokens = rest.split()
                    boundary = 1
                    while boundary < len(tokens) and (re.search(r"[^\x00-\x7f]", tokens[boundary]) or tokens[boundary] in {"de", "le", "ba", "ma", "ne", "zi", "tou", "men", "shi", "huo", "ge", "me"}):
                        boundary += 1
                    pinyin, after = " ".join(tokens[:boundary]), " ".join(tokens[boundary:])
                else:
                    pinyin = rest[:start_pos.start()].strip()
                    after = rest[start_pos.start():]
            # Parse a sequence of source POS labels, optionally parenthesized.
            pos = re.match(POS_PATTERN + r"(?:\s*[、,/;]?\s*\(?\s*" + POS_PATTERN + r"\s*\)?)*", after)
            definition = after[pos.end():].strip() if pos else after
            entries.append({"number": int(match.group(1)), "word": word,
                            "pinyin": pinyin, "pos": pos.group(0) if pos else "", "en": definition, "issues": issues,
                            "source": {"id": f"mandarinbean-level{level}", "pdfPage": int(page), "printedPage": int(page) - 1}})
    return entries


def import_english(vocabulary: list[dict], pages_by_level: dict[int, dict[str, str]]) -> dict:
    report = {}
    for level, pages in pages_by_level.items():
        canonical_readings = defaultdict(list)
        for row in vocabulary:
            if row["level"] == level:
                for form in optional_forms(word_key(row["word"])):
                    canonical_readings[form].extend(optional_forms(row["pinyin"]))
        entries = parse_english_pages(pages, level, canonical_readings)
        candidates = defaultdict(list)
        for row in vocabulary:
            if row["level"] == level:
                for word_form in optional_forms(word_key(row["word"])):
                    for pinyin_form in optional_forms(row["pinyin"]):
                        candidates[(word_form, reading_key(pinyin_form))].append(row)
        matched = set()
        unmatched = []
        for entry in entries:
            # These are verified font extraction substitutions, never a global
            # 又->口 change (又 is a valid independent source character).
            key = (word_key(entry["word"]), reading_key(entry["pinyin"]))
            options = candidates.get(key, [])
            if re.search(r"[0-9]", entry["word"]):
                options = [row for row in options if row["word"] == entry["word"]]
            if len(options) > 1:
                translations = {"proper noun": "名", "auxiliary verb": "动", "modal verb": "动", "separable verb": "动", "prefix": "前缀", "suffix": "后缀", "interjection": "叹", "preposition": "介", "conjunction": "连", "classifier": "量", "onomatopoeia": "拟声", "adjective": "形", "adverb": "副", "pronoun": "代", "numeral": "数", "particle": "助", "noun": "名", "verb": "动"}
                english_pos = entry["pos"]
                for source, target in translations.items():
                    english_pos = english_pos.replace(source, target)
                pos_key = lambda text: set(re.findall(r"前缀|后缀|拟声|[名动形副代数量介连助叹]", text))
                options = [row for row in options if pos_key(row["pos"]) == pos_key(english_pos)]
            if len(options) != 1 or options[0]["id"] in matched:
                unmatched.append(entry)
                continue
            row = options[0]
            row["en"] = entry["en"]
            # The L6 source globally translated English "verb" inside these
            # three glosses into the Han POS label. Preserve its raw wording.
            if row["id"] in {"v-3882", "v-4397", "v-4852"} and re.search(r"动 (?:s|al)", row["en"]):
                row["sourceEnglish"] = row["en"]
                row["en"] = row["en"].replace("动 s", "verbs").replace("动 al", "verbal")
                entry["issues"].append("english-source-gloss-corrected")
            row["enSource"] = dict(entry["source"], sourceNumber=entry["number"])
            row["quality"]["status"] = "partial-enrichment"
            row["quality"]["issues"].remove("missing-en")
            row["quality"]["issues"].extend(entry["issues"])
            matched.add(row["id"])
        report[level] = {"sourceEntries": len(entries), "matched": len(matched), "unmatched": unmatched,
                         "missingIds": [row["id"] for row in vocabulary if row["level"] == level and row["id"] not in matched]}
    return report


def tone_marks(value: str) -> str:
    """Convert CC-CEDICT numbered pinyin without discarding neutral tones."""
    value = value.lower().replace("u:", "ü").replace("v", "ü")
    if not value or value[-1] not in "12345":
        return value
    tone, base = int(value[-1]), value[:-1]
    if tone == 5:
        return base
    target = base.find("a")
    if target < 0:
        target = base.find("e")
    if target < 0 and "ou" in base:
        target = base.find("o")
    if target < 0:
        indices = [i for i, char in enumerate(base) if char in "aiouüê"]
        target = indices[-1] if indices else -1
    if target < 0:
        indices = [i for i, char in enumerate(base) if char in "mn"]
        target = indices[0] if indices else -1
    if target < 0:
        return base
    combining = ["\u0304", "\u0301", "\u030c", "\u0300"][tone - 1]
    return unicodedata.normalize("NFC", base[:target + 1] + combining + base[target + 1:])


def parse_character_dictionary(raw: str, characters: set[str]) -> dict[str, list[str]]:
    readings = defaultdict(set)
    for line in raw.splitlines():
        match = re.match(r"\S+ (\S+) \[([^\]]+)\]", line)
        if match and match.group(1) in characters:
            readings[match.group(1)].add(match.group(2).lower())
    return {char: sorted(values) for char, values in readings.items()}


def character_dictionary(output: Path, characters: set[str], refresh: bool = False) -> tuple[dict, dict]:
    """Use retained tone-number data offline; explicitly refresh from publisher."""
    cache = output / "characters.json"
    metadata_file = output / "sources.json"
    if not refresh and cache.exists() and metadata_file.exists():
        previous = json.loads(cache.read_text(encoding="utf-8"))
        readings = {row["char"]: row["pinyinSource"]["sourcePinyin"] for row in previous if row.get("pinyinSource", {}).get("id") == "cc-cedict"}
        metadata = next((row for row in json.loads(metadata_file.read_text(encoding="utf-8"))["sources"] if row["id"] == "cc-cedict"), None)
        if metadata and characters.issubset(readings):
            return readings, metadata
    url = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz"
    raw = gzip.decompress(urlopen(url, timeout=45).read())
    text = raw.decode("utf-8")
    readings = parse_character_dictionary(text, characters)
    metadata = {"id": "cc-cedict", "title": "CC-CEDICT character pronunciations",
                "url": url, "home": "https://www.mdbg.net/chinese/dictionary?lang=en&page=cc-cedict",
                "role": "character-pronunciations", "attribution": "CC-CEDICT contributors; distributed by MDBG",
                "license": "CC-BY-SA-4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
                "retrievedAt": datetime.now(timezone.utc).isoformat(), "uncompressedSha256": hashlib.sha256(raw).hexdigest(),
                "modifications": "Retained only the 1,940 source characters; deduplicated readings ignoring capitalization and converted tone numbers to marks."}
    return readings, metadata


def extract_characters(pages: dict[str, str], vocabulary: list[dict] | None = None, dictionary: dict[str, list[str]] | None = None) -> list[dict]:
    sections = [("read", 1, 267, 268), ("read", 2, 269, 269), ("read", 3, 270, 271),
                ("read", 4, 272, 274), ("read", 5, 275, 277), ("read", 6, 278, 280),
                ("write", 2, 288, 288), ("write", 3, 289, 289), ("write", 4, 290, 290),
                ("write", 5, 291, 291), ("write", 6, 292, 292)]
    records = []
    for kind, level, first, last in sections:
        for page in range(first, last + 1):
            text = normalize(pages.get(str(page), ""))
            for number, char in re.findall(r"(?m)^\s*(\d+)\.\s*([\u3400-\u9fff])\s*$", text):
                associated = [row for row in (vocabulary or []) if char in row["word"]]
                single = [row for row in associated if word_key(row["word"]) == char]
                source_readings = (dictionary or {}).get(char, [])
                record = {"id": f"c-{kind}-{level}-{int(number):03d}", "char": char,
                                "kind": kind, "level": level,
                                "pinyin": sorted({row["pinyin"] for row in single} | {tone_marks(reading) for reading in source_readings}),
                                "words": [row["id"] for row in associated],
                                "source": {"id": SYLLABUS_ID, "pdfPage": page, "printedPage": page - 2}}
                if source_readings:
                    record["pinyinSource"] = {"id": "cc-cedict", "sourcePinyin": source_readings}
                records.append(record)
    return records


def load_pages(cache: Path, source_id: str, cache_file: str) -> dict[str, str]:
    path = cache / cache_file
    if path.exists():
        if path.suffix == ".json":
            return json.loads(path.read_text(encoding="utf-8"))
        raw = path.read_text(encoding="utf-8")
        parts = re.split(r"\n?===== PDF PAGE (\d+) =====\n", raw)
        return {parts[i]: parts[i + 1] for i in range(1, len(parts), 2)}
    from pypdf import PdfReader
    return {str(i): page.extract_text() or "" for i, page in enumerate(PdfReader(PDFS[source_id]).pages, 1)}


def source_metadata() -> list[dict]:
    rows = []
    for source_id, path in PDFS.items():
        row = {"id": source_id, "title": path.name, "path": str(path),
               "role": "canonical-catalog" if source_id == SYLLABUS_ID else "english-glosses",
               "provenance": "user-supplied PDF", "redistributionLicense": "not specified in supplied PDF"}
        if path.exists():
            row["sha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
            from pypdf import PdfReader
            row["pdfPageCount"] = len(PdfReader(path).pages)
        rows.append(row)
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-root", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--output", type=Path, default=ROOT / "data")
    parser.add_argument("--refresh-character-dictionary", action="store_true", help="Retrieve the current CC-CEDICT pronunciation snapshot; otherwise reuse retained tone-number readings offline")
    args = parser.parse_args()
    pages = load_pages(args.cache_root, SYLLABUS_ID, "hsk4-6-user-files/document-3-pages.json")
    vocabulary = extract_vocabulary(pages)
    if [row["sourceNumber"] for row in vocabulary] != list(range(1, 5401)):
        raise ValueError("Canonical vocabulary numbers must be exactly 1..5400")
    english = {4: load_pages(args.cache_root, "mandarinbean-level4", "hsk4-6-user-files/document-1-pages.json"),
               5: load_pages(args.cache_root, "mandarinbean-level5", "hsk5-user-files/document-1.txt"),
               6: load_pages(args.cache_root, "mandarinbean-level6", "hsk4-6-user-files/document-2-pages.json")}
    report = import_english(vocabulary, english)
    characters = extract_characters(pages, vocabulary)
    dictionary, dictionary_metadata = character_dictionary(args.output, {row["char"] for row in characters}, args.refresh_character_dictionary)
    characters = extract_characters(pages, vocabulary, dictionary)
    sources = {"catalogVersion": CATALOG_VERSION, "sources": source_metadata() + [dictionary_metadata],
               "counts": {"vocabulary": len(vocabulary), "characters": len(characters),
                          "vocabularyByLevel": dict(Counter(row["level"] for row in vocabulary)),
                          "charactersByKindAndLevel": {kind: dict(Counter(row["level"] for row in characters if row["kind"] == kind)) for kind in ("read", "write")}},
               "englishImport": report,
               "coverage": {"zh": sum(bool(row["zh"]) for row in vocabulary),
                            "en": sum(bool(row["en"]) for row in vocabulary),
                            "th": sum(bool(row["th"]) for row in vocabulary),
                            "threeTranslatedExamples": sum(len(row["examples"]) >= 3 and all(example.get(key) for example in row["examples"] for key in ("zh", "en", "th")) for row in vocabulary),
                            "byLevel": {level: {"total": sum(row["level"] == level for row in vocabulary),
                                                "en": sum(row["level"] == level and bool(row["en"]) for row in vocabulary),
                                                "zh": sum(row["level"] == level and bool(row["zh"]) for row in vocabulary),
                                                "th": sum(row["level"] == level and bool(row["th"]) for row in vocabulary)} for level in range(1, 7)},
                            "collocations": sum(bool(row["collocations"]) for row in vocabulary),
                            "topics": sum(bool(row["topic"]) for row in vocabulary),
                            "grammarLinks": sum(bool(row["grammarIds"]) for row in vocabulary),
                            "characterRecordsWithPinyin": sum(bool(row["pinyin"]) for row in characters),
                            "characterRecordsWithWords": sum(bool(row["words"]) for row in characters)},
               "gaps": {"english": {"count": sum(not row["en"] for row in vocabulary), "ids": [row["id"] for row in vocabulary if not row["en"]]},
                        "chineseExplanation": {"count": 5400, "range": "v-0001..v-5400"},
                        "thaiExplanation": {"count": 5400, "range": "v-0001..v-5400"},
                        "threeTranslatedExamples": {"count": 5400, "range": "v-0001..v-5400"},
                        "characterReadingsByKindAndLevel": {kind: dict(Counter(row["level"] for row in characters if row["kind"] == kind and not row["pinyin"])) for kind in ("read", "write")}},
               "qualityIssues": dict(Counter(issue for row in vocabulary for issue in row["quality"]["issues"])),
               "notes": ["Vocabulary source numbers and sense markers are preserved; glyph forms use Unicode NFKC.",
                         "Writable level 2 is the source's combined HSK levels 1-2 section (100 characters).",
                         "Character pinyin combines all matching single-character source vocabulary readings and attributed CC-CEDICT readings; dictionary readings include polyphonic and surname readings, not only readings required at the given HSK level.",
                         "Character words are matching vocabulary IDs from the complete 5,400-entry catalog.",
                         "English glosses are user-PDF-derived; third-party CC-CEDICT is used only for character pronunciation in this extractor.",
                         "A matched English gloss does not imply a complete multilingual study entry."]}
    args.output.mkdir(parents=True, exist_ok=True)
    for name, data in [("vocabulary", vocabulary), ("characters", characters), ("sources", sources)]:
        (args.output / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"counts": sources["counts"], "coverage": sources["coverage"], "english": {level: {"matched": entry["matched"], "unmatched": len(entry["unmatched"])} for level, entry in report.items()}}, ensure_ascii=True))


if __name__ == "__main__":
    main()
