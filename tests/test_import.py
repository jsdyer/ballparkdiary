import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from import_games import compile_games, EDITION, line_innings, NOTICE, verified_archive


def record(date):
    r = ['']*161
    r[:7] = [date,'0','Tue' if date.endswith('01') else 'Wed','MON','NL','81','TOR']
    r[9:13] = ['10','0','54','D']
    r[16:21] = ['TOR02','23456','152','(10)00000000','000000000']
    for i in [22,50,45,73]:
        r[i] = '0'
    for i in [102,104,*range(106,158,3)]:
        r[i] = 'Example starter'
    return r


class TestImport(unittest.TestCase):
    def compile(self, rows):
        with patch.dict(EDITION,expected={'1997':[2,2,2,2]}):
            return compile_games(lambda year:rows, {'TOR02':['SkyDome','Toronto']})

    def test_files_match_edition_and_credit(self):
        data = json.loads((ROOT/'web/games.json').read_text())
        self.assertEqual(len(data['games']),sum(c[-1] for c in EDITION['expected'].values()))
        self.assertEqual(data['retrieved'],EDITION['retrieved'])
        self.assertEqual(data['notice'],NOTICE)
        self.assertIn(NOTICE,(ROOT/'README.md').read_text())

    def test_reordered_rows(self):
        a,b = record('19970701'),record('19970702')
        self.assertEqual(self.compile([a,b])['games'], self.compile([b,a])['games'])

    def test_wrong_hash_and_incomplete_or_duplicate_rows_fail(self):
        with self.assertRaisesRegex(ValueError,'Unexpected edition'):
            verified_archive(b'html page',EDITION['sources']['logs'])
        for case in [[],[record('19970701')],[record('19970701')]*2,[['truncated']]]:
            with self.assertRaises(ValueError):
                self.compile(case)

    def test_reject_bad_date_park_and_scores(self):
        for field,value in [(2,'Mon'),(16,'???'),(9,'0'),(19,'(10)?'),(104,'')]:
            row = record('19970701')
            row[field] = value
            with self.assertRaises(ValueError):
                self.compile([row,record('19970702')])
        self.assertEqual(line_innings('00(11)00x',11),6)
