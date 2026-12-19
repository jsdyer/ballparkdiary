import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {standings, teamName} from '../web/standings.mjs';

const {seasons} = JSON.parse(readFileSync(new URL('../web/standings.json', import.meta.url)));
const table = (year, club, ...filters) => standings(seasons[year], String(year), club, ...filters);
const team = (rows, code) => rows.find(t => t.code === code);
const record = ({w,l,t,rf,ra}) => [w,l,t,rf,ra];
const codes = (year, club) => table(year, club).map(t => t.code).sort();

test('division expansion and realignment use the teams of the selected season', () => {
  assert.deepEqual(codes(1969,'MON'), ['CHN','MON','NYN','PHI','PIT','SLN']);
  assert.deepEqual(codes(1993,'MON'), ['CHN','FLO','MON','NYN','PHI','PIT','SLN']);
  assert.deepEqual(codes(1994,'MON'), ['ATL','FLO','MON','NYN','PHI']);
  assert.deepEqual(codes(1977,'TOR'), ['BAL','BOS','CLE','DET','MIL','NYA','TOR']);
  assert.deepEqual(codes(1997,'TOR'), ['BAL','BOS','DET','NYA','TOR']);
  assert.deepEqual(codes(1998,'TOR'), ['BAL','BOS','NYA','TBA','TOR']);
  assert.deepEqual(codes(1976,'TOR'), []);
  assert.deepEqual(codes(2005,'MON'), []);
});

test('end-of-day cutoffs include both games, ties and games outside the division', () => {
  const rows = [
    ['0401','TOR','NYA',3,2],
    ['0401','TOR','NYA',0,0],
    ['0401','BOS','SEA',2,3],
    ['0402','BOS','TOR',5,2]
  ];
  const day = standings(rows,'2021','TOR','0401');
  assert.deepEqual(record(day[0]), [1,0,1,3,2]);
  assert.equal(day[0].pct, 1);
  assert.equal(team(day,'NYA').gb, 1);
  assert.equal(team(day,'BOS').rank, 2);
  assert.equal(team(day,'NYA').rank, 2);
  assert.equal(team(day,'BAL').pct, null);
  assert.equal(team(day,'BAL').rank, 0);
  assert.deepEqual(record(team(standings(rows,'2021','TOR'),'TOR')), [1,1,1,5,7]);
});

// Benchmarks from https://www.mlb.com/standings/{season} and the two 1981
// half-season tables. Expos won the second half, not the overall standings.
test('1981 split season, strike gap and half-game margin', () => {
  const first = table(1981,'MON','','1');
  assert.deepEqual(first, table(1981,'MON','0611'));
  assert.deepEqual(first, table(1981,'MON','0701'));
  assert.deepEqual(record(team(first,'MON')), [30,25,0,230,210]);
  assert.deepEqual(record(team(table(1981,'TOR','','1'),'TOR')), [16,42,0,186,271]);
  const second = table(1981,'MON','','2');
  assert.equal(second[0].code, 'MON');
  assert.deepEqual(record(second[0]), [30,23,0,213,184]);
  assert.equal(team(second,'SLN').gb, 0.5);
  const overall = table(1981,'MON');
  assert.equal(overall[0].code, 'SLN');
  assert.equal(team(overall,'MON').gb, 2);
});

test('regular-season results span opening years, playoffs, strike and recent data', () => {
  for (const [year,club,expected] of [
    [1969,'MON',[52,110,0,582,791]],
    [1977,'TOR',[54,107,0,605,822]],
    [1992,'TOR',[96,66,0,780,682]],
    [1993,'TOR',[95,67,0,847,742]],
    [1993,'MON',[94,68,1,732,682]],
    [1994,'MON',[74,40,0,585,454]],
    [2004,'MON',[67,95,0,635,769]],
    [2026,'TOR',[79,83,0,648,694]]
  ]) assert.deepEqual(record(team(table(year,club),club)), expected, club + ' ' + year);
  assert.deepEqual(table(1994,'MON','0811'), table(1994,'MON'));
  assert.equal(table(1994,'MON')[0].code, 'MON');
  assert.equal(team(table(2026,'TOR'),'TOR').gb, 19);
  // July 12, 1979, second game was recorded as 0–0 but forfeited to Detroit.
  assert.deepEqual(record(team(table(1979,'TOR'),'DET')), [85,76,0,770,738]);
});

test('2025 equal records share first place before postseason tiebreakers', () => {
  const east = table(2025,'TOR');
  assert.deepEqual(east.slice(0,3).map(t => t.rank), [1,1,3]);
  for (const code of ['TOR','NYA']) {
    const row = team(east,code);
    assert.equal(row.rank, 1);
    assert.equal(row.gb, 0);
    assert.equal(row.pct, 94/162);
  }
});

test('every Canadian season matches the regular games in the scorebook', () => {
  const {games} = JSON.parse(readFileSync(new URL('../web/games.json', import.meta.url)));
  const totals = new Map();
  for (const row of games) {
    if (row[16] !== 'REG') continue;
    const [id,away,,,a,h] = row;
    for (const [club,rs,ra] of [[away,a,h],[id.slice(0,3),h,a]]) {
      if (club !== 'MON' && club !== 'TOR') continue;
      const key = club + id.slice(3,7);
      const line = totals.get(key) || [0,0,0,0,0];
      line[rs > ra ? 0 : rs < ra ? 1 : 2]++;
      line[3] += rs;
      line[4] += ra;
      totals.set(key,line);
    }
  }
  for (const year of Object.keys(seasons)) {
    for (const club of ['TOR','MON']) {
      const row = team(table(year,club),club);
      assert.deepEqual(row && record(row), totals.get(club + year), club + year);
      totals.delete(club + year);
    }
  }
  assert.equal(totals.size, 0);
});

test('club display names follow the season', () => {
  assert.equal(teamName('TBA','2007'),'Tampa Bay Devil Rays');
  assert.equal(teamName('TBA','2008'),'Tampa Bay Rays');
  assert.equal(teamName('CLE','2021'),'Cleveland Indians');
  assert.equal(teamName('CLE','2022'),'Cleveland Guardians');
  assert.equal(teamName('ANA','2004'),'Anaheim Angels');
  assert.equal(teamName('ANA','2005'),'Los Angeles Angels of Anaheim');
  assert.equal(teamName('ANA','2016'),'Los Angeles Angels');
  assert.equal(teamName('OAK','2024'),'Oakland Athletics');
  assert.equal(teamName('ATH','2025'),'Athletics');
});
