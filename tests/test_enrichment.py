"""Content/provenance invariants; never use coverage numbers as linguistic approval."""
import importlib.util
import json
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("enrichment", ROOT / "scripts" / "enrich_content.py")
enrichment = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(enrichment)


class EnrichmentContentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = enrichment.catalog()
        cls.records = enrichment.read_json(ROOT / "data" / "enrichment.json")
        cls.authored = enrichment.read_json(ROOT / "data" / "external" / "authored.json")

    def test_exact_canonical_ids_preserved(self):
        self.assertEqual(set(self.records), {row["id"] for row in self.rows})
        self.assertEqual(set(self.records), {f"v-{n:04d}" for n in range(1, 5401)})

    def test_missing_material_is_explicit(self):
        for identifier, record in self.records.items():
            issues = record["quality"]["issues"]
            self.assertIs(record["quality"]["professionalReview"], False, identifier)
            for lang in ("zh", "en", "th"):
                if not record[lang]:
                    self.assertIn(f"missing-definition-{lang}", issues, identifier)
            if len(record["examples"]) < 3:
                self.assertIn("fewer-than-three-contextual-examples", issues, identifier)
                self.assertFalse(record["quality"]["complete"], identifier)
            if record["quality"]["complete"]:
                self.assertTrue(all(record[lang] for lang in ("zh", "en", "th")), identifier)
                self.assertGreaterEqual(len(record["examples"]), 3, identifier)
                self.assertTrue(all(ex.get(lang) for ex in record["examples"] for lang in ("zh", "en", "th")), identifier)

    def test_authored_core_entries_have_three_distinct_contexts(self):
        requested = {"承担", "尝试", "措施", "促进", "沟通", "改善", "观点", "效率", "掌握", "犹豫"}
        self.assertTrue(requested <= self.authored.keys())
        self.assertGreaterEqual(len(self.authored), 30)
        all_sentences = set()
        for word, record in self.authored.items():
            self.assertRegex(record["zh"], r"[\u4e00-\u9fff]")
            self.assertRegex(record["en"], r"[A-Za-z]")
            self.assertRegex(record["th"], r"[\u0e00-\u0e7f]")
            self.assertGreaterEqual(len(record["examples"]), 3)
            for example in record["examples"]:
                self.assertIn(word, example["zh"])
                self.assertNotIn(example["zh"], all_sentences)
                all_sentences.add(example["zh"])
                self.assertTrue(example["en"] and example["th"])
                self.assertNotRegex(example["zh"], r"这个词|例句|意思是|我们应该学会使用")

    def test_corpus_attribution_and_machine_provenance_retained(self):
        corpus_count = 0
        for identifier, record in self.records.items():
            for example in record["examples"]:
                source = example["source"]
                if source["name"] == "Tatoeba contributors":
                    corpus_count += 1
                    self.assertEqual(source["license"], "CC-BY-2.0-FR")
                    self.assertTrue(source["sentenceIds"]["zh"])
                    self.assertTrue(source["sentenceIds"]["en"])
                    self.assertIn("authors", source)
                    self.assertTrue(source["url"].startswith("https://tatoeba.org/"))
                elif source["name"] == "English Wiktionary contributors via Kaikki":
                    corpus_count += 1
                    self.assertEqual(source["license"], "CC-BY-SA-4.0")
                    self.assertTrue(source["url"].startswith("https://en.wiktionary.org/wiki/"))
                machine = example.get("translationSources", {}).get("th")
                if machine:
                    self.assertEqual(machine["review"], "machine-unverified")
                    self.assertEqual(machine["input"], example["en"])
                    self.assertIn("machine-translated-examples-need-review", record["quality"]["issues"], identifier)
        self.assertGreater(corpus_count, 9000)

    def test_redirect_text_is_not_counted_as_definition(self):
        for record in self.records.values():
            self.assertNotIn("NOTITLECONVERT", record["zh"])
            self.assertNotIn("請見", record["zh"])
            self.assertNotIn("รูปอักษร", record["th"])

    def test_syllabus_optional_spellings_normalize_without_changing_ids(self):
        for source, expected in (("没(有)", "没有"), ("凡(是)", "凡是"), ("差(一)点儿", "差一点儿"), ("要不（然）", "要不然")):
            self.assertEqual(enrichment.normalize(source), expected)

    def test_model_cache_has_no_tokenization_markers(self):
        path = ROOT / "data" / "external" / "machine-translations.json"
        if not path.exists():
            self.skipTest("Optional neural draft cache is not installed")
        machine = enrichment.read_json(path)
        for lang in ("zh", "th"):
            for text in machine[lang].values():
                self.assertNotIn("▁", text)
                self.assertNotIn("�", text)
                self.assertNotIn("<unk>", text)


if __name__ == "__main__":
    unittest.main()
