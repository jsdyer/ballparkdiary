"""Compile Retrosheet's reviewed Canadian regular season slice, with no network during build."""
import argparse
import csv
from datetime import datetime
import hashlib
import io
import json
from pathlib import Path
import re
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EDITION = json.loads((ROOT / 'scripts/edition.json').read_text())
NOTICE = ('The information used here was obtained free of charge from and is copyrighted by '
          'Retrosheet. Interested parties may contact Retrosheet at "www.retrosheet.org".')


def verified_archive(data, config):
    digest = hashlib.sha256(data).hexdigest()
    if digest != config['sha256']:
        raise ValueError(f"Unexpected edition for {config['url']} ({digest}). Review it before importing.")
    return ZipFile(io.BytesIO(data))


def read_source(name, path):
    entry = EDITION['sources'][name]
    if path:
        data = path.read_bytes()
    else:
        with urlopen(entry['url'], timeout=45) as request:
            data = request.read()
    return verified_archive(data, entry)


def line_innings(text, expected):
    if not re.fullmatch(r'(?:[0-9]|\([1-9][0-9]+\))+x?', text):
        raise ValueError('Invalid line score')
    values = re.findall(r'[0-9]|\([0-9]+\)|x', text)
    if sum(int(value.strip('()')) for value in values if value != 'x') != expected:
        raise ValueError('Line score disagrees with final')
    return len(values)


def compile_games(logs, parks):
    # Numeric indexes are zero-based. See Retrosheet's 161-field guide in the README.
    rows, used_parks, seen, players = [], {}, set(), {}
    for year, expected in sorted(EDITION['expected'].items()):
        counts = [0] * 4
        for r in logs(year):
            if len(r) != 161 or r[0][:4] != year:
                raise ValueError(f'Unexpected row shape or year for {year}')
            counts[0] += 1
            teams = {r[3], r[6]}
            if not {'TOR', 'MON'} & teams:
                continue
            counts[1] += int('TOR' in teams)
            counts[2] += int('MON' in teams)
            counts[3] += 1
            key = r[6] + r[0] + r[1]
            if key in seen or not re.fullmatch(r'[A-Z]{3}[0-9]{8}[012]', key):
                raise ValueError(f'Duplicate or invalid game {key}')
            seen.add(key)
            if len(teams) != 2 or r[16] not in parks or r[12] not in ('D', 'N'):
                raise ValueError(f'Unknown venue, team pair or start type for {key}')
            if datetime.strptime(r[0], '%Y%m%d').weekday() != ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].index(r[2]):
                raise ValueError(f'Inconsistent date for {key}')
            used_parks[r[16]] = parks[r[16]]
            totals = [int(r[n]) for n in [9, 10, 22, 50, 45, 73, 17, 18]]
            if min(totals) < 0 or line_innings(r[19], totals[0]) != line_innings(r[20], totals[1]):
                raise ValueError(f'Invalid game totals for {key}')
            # Names are search terms, not unique player identifiers.
            starters = [r[i] for i in [102, 104, *range(106, 158, 3)]]
            if any(not player or player == '(none)' for player in starters):
                raise ValueError(f'Missing starter for {key}')
            rows.append([key, r[3], r[16], r[12], *totals, r[19], r[20], r[13][:8],
                         [players.setdefault(player, len(players)) for player in starters]])
        if counts != expected:
            raise ValueError(f'Coverage changed for {year}. Expected {expected}, found {counts}')
    return {'notice': NOTICE, 'retrieved': EDITION['retrieved'], 'parks': dict(sorted(used_parks.items())),
            'players': list(players), 'games': sorted(rows, key=lambda r: (r[0][3:], r[0][:3]))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--logs', type=Path)
    parser.add_argument('--parks', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    with read_source('parks', args.parks) as parks, read_source('logs', args.logs) as logs:
        with parks.open('ballparks.csv') as f:
            venues = {r['PARKID']: [r['NAME'].split(';')[0], r['CITY']] for r in
                      csv.DictReader(io.TextIOWrapper(f, encoding='latin1'))}
        venues['TOR02'] = ['SkyDome', 'Toronto']
        venues['MON02'] = ['Olympic Stadium', 'Montréal']

        def read_year(year):
            with logs.open(f'gl{year}.txt') as f:
                yield from csv.reader(io.TextIOWrapper(f, encoding='latin1'))

        data = compile_games(read_year, venues)
    parts = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('],["', '],\n["')
    target = ROOT / 'web/games.json'
    if args.check:
        if target.read_text(encoding='utf-8') != parts + '\n':
            raise ValueError('Rebuilt game archive differs from the committed edition')
    else:
        tmp = target.with_suffix('.tmp')
        tmp.write_text(parts + '\n', encoding='utf-8')
        tmp.replace(target)
    print(f"{len(data['games']):,} games in {len(data['parks'])} parks. {NOTICE}")


if __name__ == '__main__':
    main()
