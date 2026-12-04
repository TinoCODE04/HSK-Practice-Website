"""Regression tests for the supplied PDF catalog, including shared pages."""
import importlib.util
import json
from collections import Counter
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("extract_sources", ROOT / "scripts/extract_sources.py")
extractor = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(extractor)
CACHE = ROOT.parent / "tmp/pdfs/hsk4-6-user-files/document-3-pages.json"


class RowParsingTests(unittest.TestCase):
    def test_multiple_grade_brackets_and_nfkc(self):
        row = extractor.parse_syllabus_row("７２ １（２）（４） 好 hǎo 形、（副）、（动）", 5)
        self.assertEqual((row["sourceNumber"], row["level"], row["word"]), (72, 1, "好"))
        self.assertEqual(row["pinyin"], "hǎo")
        self.assertEqual(row["pos"], "形、(副)、(动)")
        row = extractor.parse_syllabus_row("304 2（3）（5） 班 bān 名、量", 11)
        self.assertEqual(row["level"], 2)

    def test_missing_pos_and_sense_marker_are_retained(self):
        row = extractor.parse_syllabus_row("14 1 不客气 bú kèqi", 4)
        self.assertEqual((row["pinyin"], row["pos"]), ("bú kèqi", ""))
        self.assertEqual(extractor.parse_syllabus_row("10 1 本¹ běn 量", 4)["word"], "本1")

    def test_merged_rows_and_wrapped_pos(self):
        rows = extractor.extract_vocabulary({"5": "序号 等级 词语 拼音 词性\n45 1(2) 多 duō 形、代、(动、数、\n副)46 1 多少 duōshao 代\n3\n汉考国际"})
        self.assertEqual([row["sourceNumber"] for row in rows], [45, 46])
        self.assertEqual(rows[0]["pos"], "形、代、(动、数、副)")

    def test_english_matching_preserves_distinct_readings(self):
        rows = extractor.extract_vocabulary({"4": "1 5 薄 báo 形\n2 5 薄 bó 形"})
        english = {5: {"2": "NO. WORD PINYIN PART OF SPEECH TRANSLATION\n1 薄 bó adjective weak, slight\n2 薄 báo adjective thin\n"}}
        report = extractor.import_english(rows, english)
        self.assertEqual([row["en"] for row in rows], ["thin", "weak, slight"])
        self.assertEqual(report[5]["matched"], 2)

    def test_english_header_entry_count_is_not_a_row(self):
        pages = {"2": "NEW HSK VOCABULARY\nLevel 4\nENTRIES\n1000\nNO. WORD PINYIN PART OF SPEECH TRANSLATION\n1 啊 ā interjection ah, oh\nMandarinBean.com Page 1 Level 4"}
        entries = extractor.parse_english_pages(pages, 4)
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0]["en"], "ah, oh")

    def test_english_missing_pos_uses_canonical_reading_boundary(self):
        rows = extractor.extract_vocabulary({"4": "1 4 此次 cǐ cì\n2 5 劳动 láodòng 动、名"})
        report = extractor.import_english(rows, {
            4: {"6": "100 此次 cǐ cì this time\n"},
            5: {"31": "683 劳 verb láodòng noun 、 verb labor, work; to work\n"},
        })
        self.assertEqual(rows[0]["en"], "this time")
        self.assertEqual(rows[1]["en"], "labor, work; to work")
        self.assertIn("english-source-typo-corrected", rows[1]["quality"]["issues"])

    def test_sense_digits_after_word_and_same_reading_pos(self):
        rows = extractor.extract_vocabulary({"4": "1 5 称1 chēng 动\n2 5 称2 chēng 动\n3 4 生1 shēng 动\n4 4 生2 shēng 形"})
        extractor.import_english(rows, {
            5: {"7": "132 称 1 chēng verb to call\n133 称 2 chēng verb to weigh"},
            4: {"31": "646 生 shēng verb to give birth\n647 生 shēng adjective raw"},
        })
        self.assertEqual([row["en"] for row in rows], ["to call", "to weigh", "to give birth", "raw"])

    def test_optional_form_and_adjacent_pos_are_matchable(self):
        rows = extractor.extract_vocabulary({"4": "1 4 差(一)点儿 chà(yì)diǎnr 形、副\n2 6 凡(是) fán(shì) 副\n3 6 方方面面 fāngfāngmiànmiàn 名"})
        extractor.import_english(rows, {
            4: {"5": "70 差点儿 chàdiǎnr adjective 、 adverb almost"},
            6: {"17": "364 凡是 fánshì 副 all, every\n369 方方面面 fāngfāngmiànmiàn名 all aspects"},
        })
        self.assertEqual([row["en"] for row in rows], ["almost", "all, every", "all aspects"])

    def test_explicit_pinyin_conflict_preserves_source_and_displays_correction(self):
        rows = extractor.extract_vocabulary({"46": "1804 4 线上 xiàshàng 名"})
        extractor.import_english(rows, {4: {"38": "799 线上 xiànshàng noun online, on the internet"}})
        self.assertEqual(rows[0]["pinyin"], "xiànshàng")
        self.assertEqual(rows[0]["sourcePinyin"], "xiàshàng")
        self.assertEqual(rows[0]["en"], "online, on the internet")
        self.assertIn("source-pinyin-conflict", rows[0]["quality"]["issues"])

    def test_source_gloss_typos_and_auxiliary_label_are_explicit(self):
        rows = extractor.extract_vocabulary({"95": "3882 6 得了 déliǎo 动", "107": "4397 6 口头 kǒutóu 名、形", "118": "4852 6 所2 suǒ 助", "36": "1406 4 就是 jiùshì 副、连"})
        extractor.import_english(rows, {
            4: {"20": "408 就是 jiùshì auxiliary 、 adverb 、 conjunction precisely, exactly"},
            6: {"13": "282 得了 déliǎo 动 to finish; used after 动 s to express possibility", "35": "796 又头 kǒutóu 名、形 oral, 动 al; superficial", "54": "1254 所2 suǒ 助 used to indicate passive voice or to nominalize 动 s"},
        })
        by_id = {row["id"]: row for row in rows}
        self.assertEqual(by_id["v-1406"]["en"], "precisely, exactly")
        self.assertEqual(by_id["v-4397"]["en"], "oral, verbal; superficial")
        self.assertIn("动 al", by_id["v-4397"]["sourceEnglish"])
        self.assertIn("verbs", by_id["v-3882"]["en"])
        self.assertIn("verbs", by_id["v-4852"]["en"])
        self.assertIn("english-source-gloss-corrected", by_id["v-4397"]["quality"]["issues"])

    def test_dictionary_keeps_polyphonic_readings_and_tone_marks(self):
        dictionary = extractor.parse_character_dictionary("長 长 [chang2] /long/\n長 长 [zhang3] /to grow/\n長 长 [Zhang3] /surname/\n女 女 [nu:3] /woman/\n長大 长大 [zhang3 da4] /grow up/", {"长", "女"})
        self.assertEqual(dictionary, {"长": ["chang2", "zhang3"], "女": ["nu:3"]})
        self.assertEqual([extractor.tone_marks(p) for p in ["chang2", "zhang3", "nu:3", "liu2", "gui4", "ma5"]], ["cháng", "zhǎng", "nǚ", "liú", "guì", "ma"])
        chars = extractor.extract_characters({"269": "1. 长\n2. 女"}, [], dictionary)
        self.assertEqual(chars[0]["pinyin"], ["cháng", "zhǎng"])
        self.assertEqual(chars[0]["pinyinSource"]["id"], "cc-cedict")

    def test_character_words_include_the_full_catalog(self):
        rows = extractor.extract_vocabulary({"16": "505 3 快乐 kuàilè 形"})
        chars = extractor.extract_characters({"269": "1. 乐"}, rows)
        self.assertEqual(chars[0]["words"], ["v-0505"])


class SourceCatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = json.loads(CACHE.read_text(encoding="utf-8"))
        cls.rows = extractor.extract_vocabulary(cls.pages)

    def test_exact_count_and_stable_source_ids(self):
        self.assertEqual(len(self.rows), 5400)
        self.assertEqual([row["sourceNumber"] for row in self.rows], list(range(1, 5401)))
        self.assertEqual([row["id"] for row in self.rows], [f"v-{i:04d}" for i in range(1, 5401)])
        self.assertEqual(Counter(row["level"] for row in self.rows), {1: 300, 2: 200, 3: 500, 4: 1000, 5: 1600, 6: 1800})

    def test_shared_boundary_pages_retain_both_levels(self):
        by_n = {row["sourceNumber"]: row for row in self.rows}
        for before, after, page in [(300, 301, 11), (500, 501, 15), (1000, 1001, 27), (2000, 2001, 51), (3600, 3601, 89)]:
            self.assertEqual(by_n[before]["source"]["pdfPage"], page)
            self.assertEqual(by_n[after]["source"]["pdfPage"], page)
        self.assertEqual(by_n[5400]["source"]["pdfPage"], 132)

    def test_homographs_sense_markers_and_empty_enrichment(self):
        self.assertEqual(self.rows[9]["word"], "本1")
        readings = {row["pinyin"] for row in self.rows if row["word"].rstrip("1234567890") == "长"}
        self.assertTrue({"cháng", "zhǎng"}.issubset(readings))
        self.assertTrue(all(row["examples"] == [] and row["zh"] == "" and row["th"] == "" for row in self.rows))

    def test_all_supplied_english_definitions_match_without_order_assumptions(self):
        rows = extractor.extract_vocabulary(self.pages)
        cache_root = ROOT.parent / "tmp/pdfs"
        english = {
            4: extractor.load_pages(cache_root, "mandarinbean-level4", "hsk4-6-user-files/document-1-pages.json"),
            5: extractor.load_pages(cache_root, "mandarinbean-level5", "hsk5-user-files/document-1.txt"),
            6: extractor.load_pages(cache_root, "mandarinbean-level6", "hsk4-6-user-files/document-2-pages.json"),
        }
        report = extractor.import_english(rows, english)
        self.assertEqual({level: data["matched"] for level, data in report.items()}, {4: 1000, 5: 1600, 6: 1800})
        self.assertTrue(all(not data["unmatched"] for data in report.values()))
        self.assertEqual(sum(bool(row["en"]) for row in rows), 4400)

    def test_character_counts_and_source_pages(self):
        chars = extractor.extract_characters(self.pages, self.rows)
        reads = [row for row in chars if row["kind"] == "read"]
        writes = [row for row in chars if row["kind"] == "write"]
        self.assertEqual(Counter(row["level"] for row in reads), {1: 246, 2: 125, 3: 284, 4: 441, 5: 431, 6: 413})
        self.assertEqual(Counter(row["level"] for row in writes), {2: 100, 3: 150, 4: 150, 5: 150, 6: 150})
        self.assertEqual(sum(row["level"] <= 4 for row in reads), 1096)
        self.assertEqual(sum(row["level"] <= 4 for row in writes), 400)
        self.assertEqual(len({row["id"] for row in chars}), len(chars))


if __name__ == "__main__":
    unittest.main()
