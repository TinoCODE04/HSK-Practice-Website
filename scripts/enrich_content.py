#!/usr/bin/env python3
"""Reproducible, provenance-preserving vocabulary enrichment (Python stdlib).

Run --download once to refresh filtered open-data snapshots, then run offline.
No personal records, credentials, or private documents are sent to providers.
The syllabus numbers, never alphabetical order or third-party HSK lists, bind IDs.
"""
from __future__ import annotations

import argparse
import bz2
import collections
import concurrent.futures
import datetime as dt
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sys
import urllib.parse
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "data" / "external"
CACHE = ROOT.parent / "tmp" / "pdfs" / "hsk4-6-user-files" / "comparison.json"
SOURCES = {
    "cedict": {"url": "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz", "license": "CC-BY-SA-4.0", "home": "https://www.mdbg.net/chinese/dictionary?lang=en&page=cc-cedict"},
    "thai-wiktionary": {"url": "https://kaikki.org/thwiktionary/raw-wiktextract-data.jsonl.gz", "license": "CC-BY-SA-4.0 / GFDL", "home": "https://kaikki.org/thwiktionary/rawdata.html"},
    "chinese-wiktionary": {"url": "https://kaikki.org/zhwiktionary/raw-wiktextract-data.jsonl.gz", "license": "CC-BY-SA-4.0 / GFDL", "home": "https://kaikki.org/zhwiktionary/rawdata.html"},
    "english-wiktionary": {"url": "https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl.gz", "license": "CC-BY-SA-4.0 / GFDL", "home": "https://kaikki.org/dictionary/Chinese/index.html"},
}
TATOEBA_HOME = "https://tatoeba.org/en/downloads"
TATOEBA_BASE = "https://downloads.tatoeba.org/exports/per_language/"
RELATED_GROUPS = ["承担 负责 责任 任务", "尝试 试 体验", "措施 办法 方式", "促进 推动 发展", "沟通 交流 联系", "改善 改进 提高", "观点 看法 意见", "效率 效果 能力", "掌握 熟悉 了解", "犹豫 决定 选择", "安排 计划 准备", "保护 爱护 维护", "表示 表达 说明", "调查 研究 分析", "坚持 持续 继续", "解决 处理 克服", "适合 合适 适应", "影响 作用 结果", "调整 改变 修改", "贡献 奉献 付出", "积极 主动 热情", "实践 实际 实验", "协调 配合 合作", "执行 实行 实施", "制定 规定 计划", "逐渐 渐渐 逐步"]


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8-sig"))


def write_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def catalog():
    path = ROOT / "data" / "vocabulary.json"
    if path.exists():
        data = read_json(path)
        if isinstance(data, dict):
            data = data.get("vocabulary", data.get("entries", list(data.values())))
        return [{"id": row["id"], "word": row.get("word", row.get("hanzi", "")), "level": row.get("level", row.get("grade")), "pinyin": row.get("pinyin", ""), "pos": row.get("pos", ""), "en": row.get("en", ""), "enSource": row.get("enSource")} for row in data]
    return [{"id": f'v-{row["n"]:04d}', "word": row["word"], "level": int(re.search(r"\d+", row["grade"])[0])} for row in read_json(CACHE)["syllabus"] if row["n"] <= 5400]


def normalize(word):
    return re.sub(r"[①②③④⑤⑥⑦⑧⑨⑩¹²³⁴⁵⁶⁷⁸⁹⁰\d]$", "", word).replace("(", "").replace(")", "").replace("（", "").replace("）", "").strip()


def remote_lines(url):
    req = urllib.request.Request(url, headers={"User-Agent": "HSKStudyOpenDataImporter/1.0 (educational; source attribution retained)"})
    with urllib.request.urlopen(req, timeout=90) as response:
        stream = gzip.GzipFile(fileobj=response) if url.endswith(".gz") else bz2.BZ2File(response) if url.endswith(".bz2") else response
        for line in io.TextIOWrapper(stream, encoding="utf-8"):
            yield line.rstrip("\n")


def fetch_cedict(words):
    entries = []
    for line in remote_lines(SOURCES["cedict"]["url"]):
        if line.startswith("#"):
            continue
        match = re.match(r"(\S+) (\S+) \[(.+?)\] /(.+)/$", line)
        if match and match[2] in words:
            entries.append({"traditional": match[1], "word": match[2], "pinyin": match[3], "glosses": match[4].split("/")})
    write_json(EXT / "cedict.json", entries)
    print("cedict", len(entries), "retained senses", flush=True)
    return entries


def fetch_wiktionary(key, words, traditional):
    entries = []
    wanted = words | set(traditional)
    for line in remote_lines(SOURCES[key]["url"]):
        row = json.loads(line)
        if row.get("word") not in wanted or row.get("lang_code") not in ("zh", "cmn"):
            continue
        entries.append(compact_wiktionary(row))
    write_json(EXT / f"{key}.json", entries)
    print(key, len(entries), "retained records", flush=True)


def compact_wiktionary(row):
    """Retain original relevant text; omit audio, dialect pronunciations and categories."""
    compact = {key: row[key] for key in ("word", "lang_code", "lang", "pos", "forms") if key in row}
    compact["senses"] = [{key: sense[key] for key in ("glosses", "tags", "examples", "form_of", "alt_of") if key in sense} for sense in row.get("senses", [])]
    compact["translations"] = [t for t in row.get("translations", []) if t.get("lang_code") in ("th", "en")]
    return compact


def fetch_tatoeba():
    links = {}
    for lang in ("eng", "tha"):
        url = f"{TATOEBA_BASE}cmn/cmn-{lang}_links.tsv.bz2"
        linked = collections.defaultdict(list)
        for line in remote_lines(url):
            a, b = line.split("\t")
            linked[a].append(b)
        links[lang] = linked
    wanted_zh = set(links["eng"]) | set(links["tha"])
    sentences = {}
    for lang in ("cmn", "eng", "tha"):
        wanted = wanted_zh if lang == "cmn" else {sid for ids in links[lang].values() for sid in ids}
        url = f"{TATOEBA_BASE}{lang}/{lang}_sentences_detailed.tsv.bz2"
        for line in remote_lines(url):
            row = line.split("\t")
            if row[0] in wanted:
                sentences[row[0]] = {"text": row[2], "author": row[3], "lang": row[1], "modified": row[5] if len(row) > 5 else ""}
        print("tatoeba", lang, "loaded", flush=True)
    pairs = []
    for sid in sorted(wanted_zh, key=int):
        if sid not in sentences:
            continue
        zh = sentences[sid]
        ens = [i for i in links["eng"].get(sid, []) if i in sentences]
        ths = [i for i in links["tha"].get(sid, []) if i in sentences]
        pairs.append({"id": sid, "zh": zh, "en": [{"id": i, **sentences[i]} for i in ens], "th": [{"id": i, **sentences[i]} for i in ths]})
    write_json(EXT / "tatoeba.json", pairs)
    print("tatoeba", len(pairs), "linked Chinese sentences retained", flush=True)


def download(rows):
    EXT.mkdir(parents=True, exist_ok=True)
    words = {normalize(row["word"]) for row in rows}
    cedict = fetch_cedict(words)
    traditional = {row["traditional"]: row["word"] for row in cedict}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        tasks = [pool.submit(fetch_wiktionary, key, words, traditional) for key in ("thai-wiktionary", "chinese-wiktionary", "english-wiktionary")]
        tasks.append(pool.submit(fetch_tatoeba))
        for task in concurrent.futures.as_completed(tasks):
            task.result()
    manifest = {"retrievedAt": dt.datetime.now(dt.timezone.utc).isoformat(), "sources": SOURCES, "tatoeba": {"home": TATOEBA_HOME, "license": "CC-BY-2.0-FR", "downloadBase": TATOEBA_BASE}, "files": {}}
    for path in sorted(EXT.glob("*.json")):
        if path.name not in ("sources.json", "authored.json"):
            manifest["files"][path.name] = {"bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    write_json(EXT / "sources.json", manifest)


def substantive_glosses(row, lang):
    result = []
    for sense in row.get("senses", []):
        if sense.get("tags") and any(tag in sense["tags"] for tag in ("no-gloss", "form-of", "alt-of", "obsolete", "archaic")):
            continue
        for gloss in sense.get("glosses", []):
            # Redirect/form text is not a definition; keep gaps explicit.
            if not gloss or re.search(r"(的(?:简体|簡體|繁體|繁体|異體|异体)|請見|请见|NOTITLECONVERT|รูป(?:แบบ|อักษร)|simplified|traditional|alternative form|^ดู\b)", gloss, re.I):
                continue
            if lang == "th" and not re.search(r"[\u0e00-\u0e7f]", gloss):
                continue
            if lang == "zh" and not re.search(r"[\u4e00-\u9fff]", gloss):
                continue
            if gloss not in result:
                result.append(gloss)
    return result


def index_dictionaries(cedict):
    traditional = {row["traditional"]: row["word"] for row in cedict}
    result = {"zh": collections.defaultdict(list), "th": collections.defaultdict(list)}
    provenance = {"zh": collections.defaultdict(list), "th": collections.defaultdict(list)}
    for key, lang in (("chinese-wiktionary", "zh"), ("thai-wiktionary", "th")):
        for row in read_json(EXT / f"{key}.json"):
            word = traditional.get(row["word"], row["word"])
            for gloss in substantive_glosses(row, lang):
                if gloss not in result[lang][word]:
                    result[lang][word].append(gloss)
                    provenance[lang][word].append({"source": key, "page": f'https://{lang}.wiktionary.org/wiki/{urllib.parse.quote(row["word"])}', "license": "CC-BY-SA-4.0"})
            if lang == "zh":
                # A directly listed Thai equivalent is a glossary translation, not a
                # newly invented Thai definition or a translation via English.
                for translation in row.get("translations", []):
                    gloss = translation.get("word", "")
                    if translation.get("lang_code") == "th" and re.search(r"[\u0e00-\u0e7f]", gloss) and gloss not in result["th"][word]:
                        result["th"][word].append(gloss)
                        provenance["th"][word].append({"source": "chinese-wiktionary-direct-thai-equivalent", "page": f'https://zh.wiktionary.org/wiki/{urllib.parse.quote(row["word"])}', "license": "CC-BY-SA-4.0"})
    return result, provenance


def pinyin_tones(pinyin, word):
    marks = ("āēīōūǖ", "áéíóúǘ", "ǎěǐǒǔǚ", "àèìòùǜ")
    tones = [next(tone for tone, chars in enumerate(marks, 1) if char in chars) for char in pinyin if any(char in chars for chars in marks)]
    if len(tones) == len(word):
        return tones
    if len(word) == 1 and not tones and pinyin:
        return [5]
    return None


def english_index(cedict, rows):
    indexed = collections.defaultdict(list)
    hints = {normalize(row["word"]): pinyin_tones(row.get("pinyin", ""), normalize(row["word"])) for row in rows}
    for row in sorted(cedict, key=lambda row: (hints.get(row["word"]) != [int(t) or 5 for t in re.findall(r"[0-5]", row["pinyin"])])):
        for gloss in row["glosses"]:
            if not re.match(r"(?:CL:|variant of |old variant of |see |surname [A-Z]|Taiwan pr\.)", gloss):
                if gloss not in indexed[row["word"]]:
                    indexed[row["word"]].append(gloss)
    return indexed


def sentence_index(rows, cedict):
    words = {normalize(row["word"]) for row in rows}
    aliases = {word: word for word in words}
    aliases.update({row["traditional"]: row["word"] for row in cedict})
    trie = {}
    for alias, word in aliases.items():
        node = trie
        for char in alias:
            node = node.setdefault(char, {})
        node.setdefault("", set()).add(word)
    indexed = collections.defaultdict(list)
    for row in read_json(EXT / "tatoeba.json"):
        text = row["zh"]["text"]
        if not 8 <= len(text) <= 70 or not row["en"]:
            continue
        # Exclude damaged exports and vulgar adult/violent contextual material.
        if re.search(r"[\ufffd]|性交|色情|强奸|強姦|自杀|自殺|杀死|殺死|他妈的|他媽的", text):
            continue
        found = set()
        for start in range(len(text)):
            node = trie
            for char in text[start:]:
                if char not in node:
                    break
                node = node[char]
                found.update(node.get("", []))
        en = row["en"][0]
        th = row["th"][0] if row["th"] else None
        example = {"zh": text, "en": en["text"], "th": th["text"] if th else "", "source": {"name": "Tatoeba contributors", "url": f'https://tatoeba.org/en/sentences/show/{row["id"]}', "license": "CC-BY-2.0-FR", "sentenceIds": {"zh": row["id"], "en": en["id"], "th": th["id"] if th else None}, "authors": {"zh": row["zh"]["author"], "en": en["author"], "th": th["author"] if th else None}, "review": "corpus-unreviewed", "match": "substring; sense and word boundaries need review"}}
        for word in found:
            indexed[word].append(example)
    wikt_path = EXT / "english-wiktionary.json"
    if wikt_path.exists():
        for row in read_json(wikt_path):
            word = aliases.get(row["word"])
            if word not in words:
                continue
            for sense in row.get("senses", []):
                for ex in sense.get("examples", []):
                    zh, en = ex.get("text", ""), ex.get("english", ex.get("translation", ""))
                    if ex.get("type") not in (None, "example") or ex.get("ref") or not 8 <= len(zh) <= 70 or not re.search(r"[A-Za-z]", en):
                        continue
                    if any(tag in ex.get("tags", []) for tag in ("Cantonese", "Min-Nan", "Hakka", "Wu", "Classical-Chinese", "Literary-Chinese")):
                        continue
                    if re.search(r"[�]|性交|色情|强奸|強姦|自杀|自殺|杀死|殺死|他妈的|他媽的", zh):
                        continue
                    indexed[word].append({"zh": zh, "en": en, "th": "", "source": {"name": "English Wiktionary contributors via Kaikki", "url": f'https://en.wiktionary.org/wiki/{urllib.parse.quote(row["word"])}', "license": "CC-BY-SA-4.0", "review": "corpus-unreviewed", "match": "dictionary headword usage example; Mandarin and sense need review"}})
    # Prefer fully translated sentences, then meaningful length; deduplicate exact and variant text.
    for word, examples in indexed.items():
        examples.sort(key=lambda ex: (not bool(ex["th"]), "dictionary headword" not in ex["source"].get("match", ""), abs(len(ex["zh"]) - 22), ex["source"].get("sentenceIds", {}).get("zh", ex["zh"])))
        chosen, seen, seen_english = [], set(), set()
        for example in examples:
            key = re.sub(r"[，。！？、,.!?\s]", "", example["zh"])
            english_key = re.sub(r"[^a-z0-9]", "", example["en"].lower())
            if key not in seen and english_key not in seen_english:
                chosen.append(example)
                seen.add(key)
                seen_english.add(english_key)
            if len(chosen) >= 3:
                break
        indexed[word] = chosen
    return indexed


def quality(record, authored=False):
    issues = []
    for lang in ("zh", "en", "th"):
        if not record.get(lang):
            issues.append(f"missing-definition-{lang}")
    examples = record.get("examples", [])
    if len(examples) < 3:
        issues.append("fewer-than-three-contextual-examples")
    for lang in ("en", "th"):
        if examples and any(not ex.get(lang) for ex in examples):
            issues.append(f"missing-example-translation-{lang}")
    if not authored:
        issues.extend(["dictionary-senses-not-aligned-to-syllabus-pos", "corpus-sense-and-naturalness-review-needed"])
    if any(source.get("review") == "machine-unverified" for sources in record.get("sources", {}).values() for source in sources):
        issues.append("machine-translated-definition-needs-review")
    if any(ex.get("translationSources", {}).get("th", {}).get("review") == "machine-unverified" for ex in examples):
        issues.append("machine-translated-examples-need-review")
    return {"status": "authored-unreviewed" if authored else "source-import-unreviewed", "issues": issues, "complete": not any(issue.startswith(("missing-", "fewer-")) for issue in issues), "professionalReview": False}


def build(rows):
    cedict = read_json(EXT / "cedict.json")
    dictionaries, provenance = index_dictionaries(cedict)
    english = english_index(cedict, rows)
    examples = sentence_index(rows, cedict)
    collocations = collections.defaultdict(list)
    aliases = {row["traditional"]: row["word"] for row in cedict}
    wikt_path = EXT / "english-wiktionary.json"
    if wikt_path.exists():
        for source_row in read_json(wikt_path):
            word = aliases.get(source_row["word"], source_row["word"])
            for sense in source_row.get("senses", []):
                for ex in sense.get("examples", []):
                    phrase = ex.get("text", "")
                    if not len(word) < len(phrase) <= 9 or ex.get("type") not in (None, "example") or re.search(r"[。！？.!?]", phrase):
                        continue
                    if source_row["word"] not in phrase or "Traditional-Chinese" in ex.get("tags", []):
                        continue
                    if phrase not in collocations[word]:
                        collocations[word].append(phrase)
    by_word = {normalize(row["word"]): row["id"] for row in rows}
    related = collections.defaultdict(set)
    for group in RELATED_GROUPS:
        terms = group.split()
        for term in terms:
            related[term].update(by_word[other] for other in terms if other != term and other in by_word)
    authored = read_json(EXT / "authored.json") if (EXT / "authored.json").exists() else {}
    machine = read_json(EXT / "machine-translations.json") if (EXT / "machine-translations.json").exists() else {"zh": {}, "th": {}}
    enriched = {}
    for row in rows:
        word = normalize(row["word"])
        record = {"zh": "；".join(dictionaries["zh"].get(word, [])[:4]), "en": row.get("en") or "; ".join(english.get(word, [])[:5]), "th": "; ".join(dictionaries["th"].get(word, [])[:4]), "collocations": collocations.get(word, [])[:5], "relatedIds": sorted(related.get(word, [])), "examples": examples.get(word, []), "sources": {"zh": provenance["zh"].get(word, [])[:4], "en": [{"source": "user-supplied-English-PDF", "reference": row.get("enSource")}] if row.get("en") else [{"source": "CC-CEDICT", "url": SOURCES["cedict"]["home"], "license": "CC-BY-SA-4.0"}] if english.get(word) else [], "th": provenance["th"].get(word, [])[:4]}}
        if word in authored:
            record.update(authored[word])
            record["sources"] = {"zh": [{"source": "original AI-assisted educational draft", "review": "not professionally reviewed"}], "en": [{"source": "original AI-assisted educational draft", "review": "not professionally reviewed"}], "th": [{"source": "original AI-assisted educational draft", "review": "not professionally reviewed"}]}
            for example in record["examples"]:
                example.setdefault("source", {"name": "original AI-assisted educational draft", "review": "authored-unreviewed", "official": False})
        else:
            apply_machine(record, machine)
        record["quality"] = quality(record, word in authored)
        enriched[row["id"]] = record
    write_json(ROOT / "data" / "enrichment.json", enriched)
    write_report(rows, enriched)
    update_manifest()
    return enriched


def update_manifest():
    path = EXT / "sources.json"
    manifest = read_json(path) if path.exists() else {}
    manifest["sources"] = SOURCES
    manifest["transform"] = "Relevant original senses, usage examples, forms and direct English/Thai translations retained for canonical syllabus forms. Audio, dialect pronunciations and categories omitted. No synthetic dictionary text added to source snapshots."
    manifest["files"] = {p.name: {"bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted(EXT.glob("*.json")) if p.name != "sources.json"}
    write_json(path, manifest)


def machine_source(lang, source_text):
    return {"source": f"Argos / OPUS-MT en-{lang} 1.9; local CTranslate2", "url": "https://github.com/argosopentech/argospm-index", "modelUrl": f"https://data.argosopentech.com/argospm/v1/translate-en_{lang}-1_9.argosmodel", "review": "machine-unverified", "inputLanguage": "en", "input": source_text, "method": "English-pivot machine translation; not direct Chinese translation"}


def apply_machine(record, machine):
    for lang in ("zh", "th"):
        source_text = definition_input(record["en"])
        if not record.get(lang) and valid_machine(machine.get(lang, {}).get(source_text, ""), lang):
            record[lang] = machine[lang][source_text]
            record["sources"][lang] = [machine_source(lang, source_text)]
    for example in record["examples"]:
        if not example.get("th") and valid_machine(machine.get("th", {}).get(example["en"], ""), "th"):
            example["th"] = machine["th"][example["en"]]
            example.setdefault("translationSources", {})["th"] = machine_source("th", example["en"])


def definition_input(english):
    """Short modern glosses are safer MT input than five mixed dictionary senses."""
    senses = []
    for sense in english.split(";"):
        if re.search(r"\((?:old|literary|archaic)\)|classifier|CL:", sense):
            continue
        sense = re.sub(r"\((?:bound form|coll\.|Tw|loanword)\)", "", sense)
        sense = re.sub(r"[\u3400-\u9fff]+(?:\|[\u3400-\u9fff]+)?\[[^]]*\]", "", sense)
        sense = re.sub(r"\[[^]]*\]", "", sense).strip()
        if sense and len(sense) < 140 and sense not in senses:
            senses.append(sense)
        if len(senses) >= 3:
            break
    return "; ".join(senses) if senses else english.split(";")[0][:140].strip()


def valid_machine(text, lang):
    if not text or re.search(r"[�▁]|<unk>", text):
        return False
    script = r"[\u0e00-\u0e7f]" if lang == "th" else r"[\u4e00-\u9fff]"
    count = len(re.findall(script, text))
    if count < 1 or count < len(re.findall(r"[A-Za-z]", text)) * 0.3:
        return False
    if re.search(r"(.{1,12})\1{4,}", text):
        return False
    fragments = [s.strip() for s in re.split(r"[;,，；]", text) if s.strip()]
    if fragments and max(collections.Counter(fragments).values()) >= 3:
        return False
    return len(text) < 600


def translate_missing(records):
    """Optional local neural drafts. Existing authored/corpus/dictionary text wins.

    Install ctranslate2 and sentencepiece into data/external/vendor (or system
    environment). Models are retrieved from the official Argos download mirror.
    Translation outputs are cached as plain text; inference packages/models need
    not ship with the site. No external translation service receives the text.
    """
    sys.path.insert(0, str(EXT / "vendor"))
    import ctranslate2
    import sentencepiece
    machine_path = EXT / "machine-translations.json"
    machine = read_json(machine_path) if machine_path.exists() else {"zh": {}, "th": {}}
    for lang in ("zh", "th"):
        machine[lang] = {source: text for source, text in machine[lang].items() if valid_machine(text, lang)}
        texts = {definition_input(record["en"]) for record in records.values() if not record.get(lang) and record.get("en")}
        if lang == "th":
            texts.update(ex["en"] for record in records.values() for ex in record["examples"] if ex.get("en") and not ex.get("th"))
        texts = sorted(texts - machine[lang].keys())
        if not texts:
            continue
        model_dir = EXT / "models" / f"translate-en_{lang}-1_9"
        if not (model_dir / "model" / "model.bin").exists():
            archive = EXT / "models" / f"en_{lang}.argosmodel"
            archive.parent.mkdir(parents=True, exist_ok=True)
            urllib.request.urlretrieve(f"https://data.argosopentech.com/argospm/v1/translate-en_{lang}-1_9.argosmodel", archive)
            with zipfile.ZipFile(archive) as package:
                # Model archive is untrusted input; ensure extraction is contained.
                for member in package.infolist():
                    target = (archive.parent / member.filename).resolve()
                    if not target.is_relative_to(archive.parent.resolve()):
                        raise ValueError("Unsafe path in model archive")
                    if "/stanza/" not in member.filename:
                        package.extract(member, archive.parent)
        processor = sentencepiece.SentencePieceProcessor(model_proto=(model_dir / "sentencepiece.model").read_bytes())
        # Native Windows readers in some wheels cannot open a Unicode absolute
        # path. The fixed project-relative model path contains only ASCII.
        os.chdir(ROOT)
        translator = ctranslate2.Translator(str((model_dir / "model").relative_to(ROOT)), device="cpu", compute_type="int8", inter_threads=2, intra_threads=4)
        for start in range(0, len(texts), 64):
            batch = texts[start:start + 64]
            inputs = [processor.encode(text, out_type=str) for text in batch]
            results = translator.translate_batch(inputs, beam_size=4, replace_unknowns=True, length_penalty=0.2, max_batch_size=1024, batch_type="tokens", max_decoding_length=256)
            for text, result in zip(batch, results):
                translated = processor.decode_pieces(result.hypotheses[0]).replace("▁", " ").strip()
                # Thai spaces emitted between subword segments are a tokenizer
                # artifact; retain spaces beside Latin words/numerals/punctuation.
                if lang == "th":
                    translated = re.sub(r"(?<=[\u0e00-\u0e7f]) +(?=[\u0e00-\u0e7f])", "", translated)
                else:
                    translated = re.sub(r"(?<=[\u4e00-\u9fff]) +(?=[\u4e00-\u9fff])", "", translated)
                if valid_machine(translated, lang):
                    machine[lang][text] = translated
            write_json(machine_path, machine)
            print("machine", lang, min(start + 64, len(texts)), "/", len(texts), flush=True)
        del translator
    write_json(EXT / "machine-provenance.json", {"engine": "CTranslate2", "engineVersion": ctranslate2.__version__, "tokenizerVersion": sentencepiece.__version__, "beamSize": 4, "computeType": "int8", "lengthPenalty": 0.2, "modelVersion": "1.9", "models": [{"language": lang, "url": f"https://data.argosopentech.com/argospm/v1/translate-en_{lang}-1_9.argosmodel", "upstream": "Jörg Tiedemann and Santhosh Thottingal, OPUS-MT, EAMT 2020", "upstreamLicense": "CC-BY-4.0 (as declared in model README)", "archiveSha256": hashlib.sha256((EXT / "models" / f"en_{lang}.argosmodel").read_bytes()).hexdigest() if (EXT / "models" / f"en_{lang}.argosmodel").exists() else None} for lang in ("zh", "th")], "review": "machine-unverified", "translationRoute": "English → target language locally; Chinese source examples retain their original corpus English translations"})


def write_report(rows, records):
    lines = ["# Vocabulary enrichment: measured coverage", "", "Generated by `python scripts/enrich_content.py`. Refresh licensed snapshots with `--download`; normal builds are offline and deterministic. No private study records are uploaded.", "", "## Coverage", "", "| Level | Entries | Chinese definition | English definition | Thai definition | ≥3 Chinese+English examples | ≥3 trilingual examples | All required fields |", "|---|---:|---:|---:|---:|---:|---:|---:|"]
    for level in (1, 2, 3, 4, 5, 6, "all"):
        ids = [row["id"] for row in rows if level == "all" or int(row["level"]) == level]
        selected = [records[i] for i in ids]
        counts = [sum(bool(record.get(lang)) for record in selected) for lang in ("zh", "en", "th")]
        counts += [sum(len(record["examples"]) >= 3 and all(ex["zh"] and ex["en"] for ex in record["examples"]) for record in selected), sum(len(record["examples"]) >= 3 and all(ex["zh"] and ex["en"] and ex["th"] for ex in record["examples"]) for record in selected), sum(record["quality"]["complete"] for record in selected)]
        lines.append(f'| {level} | {len(ids)} | ' + " | ".join(map(str, counts)) + " |")
    lines += ["", "**All required fields is a structural count, not a claim of professional review.** Every imported row remains `source-import-unreviewed`; original material is `authored-unreviewed`. Machine-generated fields carry additional review issues. The complete syllabus is not yet complete reviewed learning content.", "", "## Sources and licenses", "", "- CC-CEDICT contributors, distributed by [MDBG](https://www.mdbg.net/chinese/dictionary?lang=en&page=cc-cedict), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The intentionally downloadable database is used; dictionary search pages are not scraped. Supplied English PDF glosses are preferred when available, with their source references preserved.", "- [Chinese Wiktionary via Kaikki/Wiktextract](https://kaikki.org/zhwiktionary/rawdata.html), [Thai Wiktionary via Kaikki/Wiktextract](https://kaikki.org/thwiktionary/rawdata.html), and [English Wiktionary Chinese entries via Kaikki](https://kaikki.org/dictionary/Chinese/index.html), Wiktionary CC BY-SA / GFDL. Wiktionary-derived definitions and usage examples are attributed per page; preserve this attribution and share-alike terms when redistributing these data adaptations. Relevant original source fields are retained for audit. Direct Thai equivalents in Chinese Wiktionary supplement Thai-edition definitions.", "- [Tatoeba contributors](https://tatoeba.org/en/downloads), [CC BY 2.0 France](https://creativecommons.org/licenses/by/2.0/fr/). Each imported example retains original sentence IDs, contributor usernames, and a direct source link. Direct corpus translation links are used; additional local machine translations are identified separately. Sentence authorship is corpus attribution, not independent linguistic approval.", "- The selected original entries are AI-assisted educational drafts, with three separately authored contexts and original English/Thai translations. They are not professionally checked, and are not represented as official HSK examples.", "- Optional local translation drafts use [Argos models](https://github.com/argosopentech/argospm-index) EN→Thai / EN→Chinese version 1.9 through [CTranslate2](https://github.com/OpenNMT/CTranslate2). Their model README attributes Jörg Tiedemann and Santhosh Thottingal, *OPUS-MT — Building open translation services for the World*, EAMT 2020, and declares the upstream model CC BY 4.0. Exact engine/tokenizer versions, model hashes, parameters and download URLs are in `data/external/machine-provenance.json`. The site needs no inference engine or API key.", "", "The open dictionary adaptations are distributed under CC BY-SA 4.0; Tatoeba sentences retain CC BY 2.0 FR. These terms concern the content data, not an assertion about the application code license. Source URLs, retrieval time and SHA-256 hashes are in `data/external/sources.json`.", "", "## Machine draft accounting", "", "| Field | Entries/examples using local machine translation |", "|---|---:|"]
    for lang in ("zh", "th"):
        count = sum(any(s.get("review") == "machine-unverified" for s in record.get("sources", {}).get(lang, [])) for record in records.values())
        lines.append(f"| {lang} glossary | {count} |")
    machine_examples = sum(bool(ex.get("translationSources", {}).get("th")) for record in records.values() for ex in record["examples"])
    lines += [f"| Thai example translations (associations; shared sentences may repeat) | {machine_examples} |", "", "Local drafts translate short English glosses and existing corpus English sentence translations. The route is English→target, so Chinese sense mistakes in the English corpus can propagate. They are `machine-unverified`, not human-reviewed Chinese/Thai teaching material. Dictionary/corpus Thai and authored originals take priority. Repetitive, damaged and untranslated outputs are rejected, and rejected gaps remain empty.", "", "## Matching and limitations", "", "IDs come from the supplied 317-page syllabus source numbers (v-0001 through v-5400). Third-party HSK lists never define IDs or levels. CC-CEDICT supplies traditional/simplified aliases for matching, and pinyin tone patterns prioritize matching readings where reliable. Original Chinese definition spelling is preserved, so some definitions/examples use traditional characters. Redirect-only Wiktionary glosses are rejected. Tatoeba matching is by Chinese substring: compounds, polysemy and word boundaries require review. English Wiktionary headword usage examples are preferred where present, with quotations/citations and explicitly non-Mandarin examples excluded. Sentences are deduplicated by both Chinese and English text and restricted to 8–70 Chinese characters, but three sentences are not guaranteed to cover three different real-life situations or senses. No generic template sentences are generated. No public translation endpoint is used.", "", "## Reproduction", "", "Run `python scripts/enrich_content.py` for an offline deterministic rebuild from the retained snapshots and translation cache. Run `--download` to refresh public source snapshots. For optional new machine drafts, first install `ctranslate2` and `sentencepiece` (the recorded build used `pip install --target data/external/vendor --no-deps ctranslate2 sentencepiece`), then run `python scripts/enrich_content.py --machine`; it retrieves official Argos models if missing. Models and Python wheels are build-time tools and need not ship with the web application.", "", "## Completing the catalog", "", "Use `data/enrichment.json` quality issues as a work queue. Supply missing contexts and definitions, align dictionary senses with the syllabus part of speech, check sentence boundaries and naturalness, correct machine translations, and obtain bilingual review. Add originals in `data/external/authored.json` keyed by normalized Chinese word, then rebuild. Do not add universal example templates to inflate coverage."]
    (ROOT / "docs" / "enrichment-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("enrichment", len(records), "entries; structurally complete", sum(r["quality"]["complete"] for r in records.values()), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="Refresh open-data snapshots before generating enrichment")
    parser.add_argument("--machine", action="store_true", help="Create missing Chinese/Thai translation drafts locally (requires optional CTranslate2 and SentencePiece)")
    args = parser.parse_args()
    rows = catalog()
    if args.download:
        download(rows)
    records = build(rows)
    if args.machine:
        translate_missing(records)
        build(rows)
