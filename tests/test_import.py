from collections import Counter
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from import_games import compile_games, EDITION, line_innings, NOTICE, verified_archive


def record(date):
    r = [''] * 161
    r[:7] = [date, '0', 'Tue' if date.endswith('01') else 'Wed', 'MON', 'NL', '81', 'TOR']
    r[9:13] = ['10', '0', '54', 'D']
    r[16:21] = ['TOR02', '23456', '152', '(10)00000000', '000000000']
    for i in [22, 50, 45, 73]:
        r[i] = '0'
    for i in [102, 104, *range(106, 158, 3)]:
        r[i] = 'Example starter'
    return r


class TestImport(unittest.TestCase):
    def compile(self, rows, playoff_rows=(), expected_postseason=None):
        with patch.dict(EDITION, expected={'1997': [2, 2, 2, 2]},
                        postseason=expected_postseason or {}):
            return compile_games(lambda year: rows, {'TOR02': ['SkyDome', 'Toronto']},
                                 lambda phase: playoff_rows if phase == 'WS' else [])

    def test_files_match_edition_and_credit(self):
        data = json.loads((ROOT / 'web/games.json').read_text())
        standings = json.loads((ROOT / 'web/standings.json').read_text())
        for archive in (data, standings):
            self.assertEqual(archive['retrieved'], EDITION['retrieved'])
            self.assertEqual(archive['notice'], NOTICE)
        self.assertIn(NOTICE, (ROOT / 'README.md').read_text())

        self.assertEqual(standings['seasons'].keys(), EDITION['expected'].keys())
        regular = Counter()
        postseason = Counter()
        ids = set()
        for row in data['games']:
            key = row[0]
            self.assertNotIn(key, ids)
            ids.add(key)
            year = key[3:7]
            if row[16] == 'REG':
                self.assertEqual(row[17], 0)
                regular[year, key[7:11], row[1], key[:3], row[4], row[5]] += 1
            else:
                postseason[year, row[16]] += 1
                self.assertEqual(row[17], postseason[year, row[16]])
        self.assertEqual(postseason, Counter({
            (year, phase): total for year, rounds in EDITION['postseason'].items()
            for phase, total in rounds.items()
        }))

        # Every Canadian regular-season result must occur exactly once in both files.
        canadian = Counter()
        for year, scores in standings['seasons'].items():
            self.assertEqual(scores, sorted(scores, key=lambda r: r[0]))
            tor = mon = either = 0
            for result in scores:
                day, away, home, a, h = result[:5]
                self.assertIn(len(result), (5, 6))
                if len(result) == 6:
                    self.assertIn(result[5], ('H', 'V'))
                if {'MON', 'TOR'}.intersection((away, home)):
                    tor += int('TOR' in (away, home))
                    mon += int('MON' in (away, home))
                    either += 1
                    canadian[year, day, away, home, a, h] += 1
            self.assertEqual([len(scores), tor, mon, either], EDITION['expected'][year])
        self.assertEqual(regular, canadian)

    def test_historical_exceptions_and_postseason(self):
        data = json.loads((ROOT / 'web/games.json').read_text())
        cards = {r[0]: r for r in data['games']}
        self.assertEqual(cards['MON198110190'][16:], ['LCS', 5])
        self.assertEqual(cards['TOR199310230'][16:], ['WS', 6])
        self.assertEqual(cards['TOR202511010'][16:], ['WS', 7])
        self.assertEqual(data['parks'][cards['TOR199310230'][2]][0], 'SkyDome')
        self.assertEqual(data['parks'][cards['TOR202511010'][2]][0], 'Rogers Centre')
        self.assertEqual(cards['TOR197709150'][18], 'H')
        self.assertEqual(cards['PHI201006260'][18:], ['', True])
        self.assertEqual(cards['TBA202007240'][10], 0)
        seasons = json.loads((ROOT / 'web/standings.json').read_text())['seasons']
        self.assertIn(['0712', 'DET', 'CHA', 0, 0, 'V'], seasons['1979'])

    def test_reordered_rows(self):
        a, b = record('19970701'), record('19970702')
        self.assertEqual(self.compile([a, b]), self.compile([b, a]))

    def test_wrong_hash_and_incomplete_or_duplicate_rows_fail(self):
        with self.assertRaisesRegex(ValueError, 'Unexpected edition'):
            verified_archive(b'html page', EDITION['sources']['gl1969'])
        for case in [[], [record('19970701')], [record('19970701')] * 2, [['truncated']]]:
            with self.assertRaises(ValueError):
                self.compile(case)

    def test_missing_round_and_skipped_series_game_fail(self):
        rows = [record('19970701'), record('19970702')]
        with self.assertRaisesRegex(ValueError, 'Postseason coverage'):
            self.compile(rows, [], {'1997': {'WS': 1}})
        game = record('19971001')
        game[2], game[5], game[8] = 'Wed', '2', '2'
        with self.assertRaisesRegex(ValueError, 'series game'):
            self.compile(rows, [game], {'1997': {'WS': 1}})

    def test_reject_bad_date_park_and_scores(self):
        for field, value in [(2, 'Mon'), (16, '???'), (9, '0'), (19, '(10)?'), (104, ''), (14, 'X')]:
            row = record('19970701')
            row[field] = value
            with self.assertRaises(ValueError):
                self.compile([row, record('19970702')])
        self.assertEqual(line_innings('00(11)00x', 11), 6)
