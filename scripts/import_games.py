"""Build Canadian scorecards and MLB standings inputs from pinned Retrosheet ZIPs."""
import argparse
from collections import defaultdict
from contextlib import ExitStack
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
ROUNDS = ('WC', 'DS', 'LCS', 'WS')
CLUBS = {'TOR', 'MON'}


def verified_archive(data, config):
    digest = hashlib.sha256(data).hexdigest()
    if digest != config['sha256']:
        raise ValueError(f"Unexpected edition for {config['url']} ({digest}). Review it before importing.")
    return ZipFile(io.BytesIO(data))


def read_source(name, directory):
    entry = EDITION['sources'][name]
    if directory:
        data = (directory / Path(entry['url']).name).read_bytes()
    else:
        with urlopen(entry['url'], timeout=60) as request:
            data = request.read()
    return verified_archive(data, entry)


def line_innings(text, expected):
    if not re.fullmatch(r'(?:[0-9]|\([1-9][0-9]+\))+x?', text):
        raise ValueError('Invalid line score')
    values = re.findall(r'[0-9]|\([0-9]+\)|x', text)
    if sum(int(value.strip('()')) for value in values if value != 'x') != expected:
        raise ValueError('Line score disagrees with final')
    return len(values)


def validate_game(r, year, seen):
    # Field indexes below are zero-based. r[14] designates the winner of a forfeit.
    if len(r) != 161 or r[0][:4] != year:
        raise ValueError(f'Unexpected row shape or year for {year}')
    key = r[6] + r[0] + r[1]
    if key in seen or not re.fullmatch(r'[A-Z0-9]{3}[0-9]{8}[012]', key):
        raise ValueError(f'Duplicate or invalid game {key}')
    seen.add(key)
    if not re.fullmatch(r'[A-Z0-9]{3}', r[3]) or r[3] == r[6] or r[14] not in ('', 'V', 'H'):
        raise ValueError(f'Invalid teams or forfeit for {key}')
    weekday = datetime.strptime(r[0], '%Y%m%d').weekday()
    if r[2] != ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')[weekday]:
        raise ValueError(f'Inconsistent date for {key}')
    if not r[9].isdigit() or not r[10].isdigit():
        raise ValueError(f'Invalid runs for {key}')
    return key


def scorecard(r, key, parks, used_parks, players, phase, series_game):
    park = r[16]
    if park not in parks or r[12] not in ('D', 'N'):
        raise ValueError(f'Unknown venue or start type for {key}')
    venue = parks[park]
    # Preserve the original Toronto park key for existing SkyDome searches.
    if park == 'TOR02':
        if r[0][:4] < '2005':
            venue = ['SkyDome', 'Toronto']
        else:
            park = 'TOR02-R'
            venue = ['Rogers Centre', 'Toronto']
    used_parks[park] = venue
    # The 2020 logs leave attendance blank. Keep the missing-value convention.
    totals = [int(r[n]) for n in (9, 10, 22, 50, 45, 73)] + [int(r[17] or 0), int(r[18])]
    if min(totals) < 0 or line_innings(r[19], totals[0]) != line_innings(r[20], totals[1]):
        raise ValueError(f'Invalid game totals for {key}')
    starters = [r[i] for i in [102, 104, *range(106, 158, 3)]]
    if any(not player or player == '(none)' for player in starters):
        raise ValueError(f'Missing starter for {key}')
    if r[13]:
        datetime.strptime(r[13][:8], '%Y%m%d')
    row = [key, r[3], park, r[12], *totals, r[19], r[20], r[13][:8],
           [players.setdefault(player, len(players)) for player in starters], phase, series_game]
    # For a few relocated games the host batted first. Keep original IDs and line order.
    host_first = 'HTBF' in r[159].split(',')
    if r[14] or host_first:
        row.append(r[14])
    if host_first:
        row.append(True)
    return row


def compile_games(logs, parks, playoffs):
    rows, used_parks, seen, players, seasons = [], {}, set(), {}, {}
    for year, expected in sorted(EDITION['expected'].items()):
        scores = []
        counts = [0] * 4
        for r in logs(year):
            key = validate_game(r, year, seen)
            scores.append([r[0][4:], r[3], r[6], int(r[9]), int(r[10])] + ([r[14]] if r[14] else []))
            counts[0] += 1
            teams = {r[3], r[6]}
            if CLUBS & teams:
                counts[1] += int('TOR' in teams)
                counts[2] += int('MON' in teams)
                counts[3] += 1
                rows.append(scorecard(r, key, parks, used_parks, players, 'REG', 0))
        if counts != expected:
            raise ValueError(f'Coverage changed for {year}. Expected {expected}, found {counts}')
        # Group by official date, preserving original order within a doubleheader.
        seasons[year] = sorted(scores, key=lambda s: s[0])

    observed = defaultdict(dict)
    for phase in ROUNDS:
        for r in playoffs(phase):
            if len(r) != 161:
                raise ValueError(f'Unexpected row shape in {phase}')
            year = r[0][:4]
            if year not in seasons or not CLUBS.intersection((r[3], r[6])):
                continue
            key = validate_game(r, year, seen)
            # In postseason archives both game-number fields reset by series.
            game = observed[year].get(phase, 0) + 1
            if r[5] != r[8] or int(r[5]) != game:
                raise ValueError(f'Invalid series game number for {key}')
            observed[year][phase] = game
            rows.append(scorecard(r, key, parks, used_parks, players, phase, game))
    if observed != EDITION['postseason']:
        raise ValueError(f'Postseason coverage changed: {dict(observed)}')

    meta = {'notice': NOTICE, 'retrieved': EDITION['retrieved']}
    rows.sort(key=lambda r: (r[0][3:], r[0][:3]))
    return ({**meta, 'parks': dict(sorted(used_parks.items())), 'players': list(players), 'games': rows},
            {**meta, 'seasons': seasons})


def import_archives(directory):
    with ExitStack() as stack:
        archives = {k: stack.enter_context(read_source(k, directory)) for k in EDITION['sources']}
        with archives['parks'].open('ballparks.csv') as f:
            venues = {r['PARKID']: [r['NAME'].split(';')[0], r['CITY']] for r in
                      csv.DictReader(io.TextIOWrapper(f, encoding='latin1'))}
        venues['MON01'] = ['Parc Jarry', 'Montréal']
        venues['MON02'] = ['Olympic Stadium', 'Montréal']
        files = {}
        for name, archive in archives.items():
            if name == 'parks':
                continue
            for member in archive.namelist():
                label = name if name in ROUNDS else Path(member).stem.removeprefix('gl')
                if label in files:
                    raise ValueError(f'Duplicate archive entry {label}')
                files[label] = (archive, member)

        def read_log(label):
            archive, member = files[label]
            with archive.open(member) as f:
                yield from csv.reader(io.TextIOWrapper(f, encoding='latin1'))

        return compile_games(read_log, venues, read_log)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir', type=Path, help='Use local ZIPs with the filenames in edition.json')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    games, standings = import_archives(args.source_dir)
    for name, data in [('games', games), ('standings', standings)]:
        target = ROOT / 'web' / f'{name}.json'
        parts = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('],["', '],\n["') + '\n'
        if args.check:
            if target.read_text(encoding='utf-8') != parts:
                raise ValueError(f'Rebuilt {name} differs from the committed edition')
        else:
            tmp = target.with_suffix('.tmp')
            tmp.write_text(parts, encoding='utf-8')
            tmp.replace(target)
    total = sum(map(len, standings['seasons'].values()))
    print(f"{len(games['games']):,} scorecards and {total:,} regular-season results. {NOTICE}")


if __name__ == '__main__':
    main()
