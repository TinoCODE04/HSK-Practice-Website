"""Validated Python entry point for the repeatable public-content import.

Calls the shared pg importer so Python and the website never maintain divergent
SQL mappings. Original PDFs and personal browser records are never written.
"""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
rows = json.loads((ROOT / 'data/vocabulary.json').read_text(encoding='utf-8'))
assert len(rows) == 5400 and len({row['id'] for row in rows}) == 5400
assert {level: sum(row['level'] == level for row in rows) for level in range(1, 7)} == {1:300, 2:200, 3:500, 4:1000, 5:1600, 6:1800}
for file in ('characters', 'grammar', 'exams', 'questions'):
    assert isinstance(json.loads((ROOT / f'data/{file}.json').read_text(encoding='utf-8')), list)
subprocess.run(['node', '--env-file=.env.local', 'scripts/import-content.mjs'], cwd=ROOT, check=True)
