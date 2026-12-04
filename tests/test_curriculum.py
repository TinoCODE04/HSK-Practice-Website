"""Content contracts; run with python -m unittest discover -s tests -p test_curriculum.py."""
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

def read(name):
    path = ROOT / 'data' / (name + '.json')
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else []

class CurriculumTests(unittest.TestCase):
    def test_grammar_covers_all_three_levels_with_rich_content(self):
        rows = read('grammar')
        self.assertGreaterEqual(len(rows), 80, 'Full grammar catalog is absent or only a demo')
        self.assertEqual(len({r['id'] for r in rows}), len(rows))
        for level, minimum in ((4, 30), (5, 25), (6, 25)):
            self.assertGreaterEqual(sum(r['level'] == level for r in rows), minimum)
        for row in rows:
            with self.subTest(grammar=row['id']):
                for language in ('zh', 'en', 'th'):
                    self.assertGreater(len(row[language]), 20)
                self.assertGreaterEqual(len(row['examples']), 3)
                self.assertEqual(len({e['zh'] for e in row['examples']}), len(row['examples']))
                for example in row['examples']:
                    for language in ('zh', 'en', 'th'):
                        self.assertGreater(len(example[language]), 5)
                self.assertTrue(row['commonErrors'])
                for error in row['commonErrors']:
                    self.assertNotEqual(error['wrong'], error['correct'])
                    self.assertTrue(error['explanation'])
                self.assertTrue(row['compare'])
                self.assertTrue(row['sourceItems'])
                self.assertIn(row['source']['pdfPage'], range(306, 314))
                self.assertEqual(row['source']['printedPage'], row['source']['pdfPage'] - 2)

    def test_exam_totals_parts_and_writing_minimums(self):
        rows = read('exams')
        self.assertEqual({r['level'] for r in rows}, {4, 5, 6})
        for row in rows:
            level = row['level']
            self.assertEqual(row['totalQuestions'], {4: 70, 5: 72, 6: 82}[level])
            self.assertEqual(row['totalMinutes'], {4: 85, 5: 110, 6: 125}[level])
            self.assertEqual(sum(s['count'] for s in row['sections']), row['totalQuestions'])
            self.assertEqual([s['minutes'] for s in row['sections']], {4: [20,30,25],5:[25,35,40],6:[30,40,45]}[level])
            for section in row['sections']:
                self.assertEqual(sum(p['count'] for p in section['parts']), section['count'])
            self.assertEqual([t['minChars'] for t in row['writingTasks'] if t['minChars']], {4:[80],5:[100,200],6:[150,300]}[level])
            self.assertEqual(row['oral']['status'], 'verified-official')
            self.assertTrue(row['oral']['source']['url'].startswith('https://'))

    def test_questions_are_answerable_attributed_and_include_paragraph_ordering(self):
        rows = read('questions')
        self.assertGreaterEqual(len(rows), 45)
        for level in (4, 5, 6):
            selected = [r for r in rows if r['level'] == level]
            self.assertGreaterEqual(len(selected), 12)
            self.assertIn('original', {r['sourceKind'] for r in selected})
            self.assertIn('official-sample', {r['sourceKind'] for r in selected})
        self.assertTrue(any(r['level']==5 and r['type']=='ordering' and len(r['options'])==5 for r in rows))
        for row in rows:
            self.assertNotIn('audio', row, 'A local text exercise must not claim fake audio')
            self.assertGreaterEqual(len(row['options']), 2 if row['type']=='grammar_judgment' else 3)
            self.assertEqual(len(row['options']), len(set(row['options'])))
            if row['type'] == 'ordering':
                self.assertIsInstance(row['answer'], list)
                self.assertEqual(sorted(row['answer']), list(range(len(row['options']))))
            else:
                self.assertIsInstance(row['answer'], int)
                self.assertIn(row['answer'], range(len(row['options'])))
            self.assertGreater(len(row['explanation']), 12)
            if row['sourceKind'] == 'official-sample':
                self.assertTrue(row['source']['pdfPage'])
                self.assertTrue(row['source']['id'])

if __name__ == '__main__':
    unittest.main()
