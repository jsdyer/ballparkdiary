import {teamNames} from './settings.mjs';

// Retrosheet kept these IDs across changes to the clubs' public names.
export function teamName(code, year) {
  if (year) {
    if (code === 'CLE') return year < 2022 ? 'Cleveland Indians' : 'Cleveland Guardians';
    if (code === 'TBA') return year < 2008 ? 'Tampa Bay Devil Rays' : 'Tampa Bay Rays';
    if (code === 'ANA') {
      if (year < 2005) return 'Anaheim Angels';
      return year < 2016 ? 'Los Angeles Angels of Anaheim' : 'Los Angeles Angels';
    }
  }
  return teamNames[code] || code;
}

// Use the division in the selected season, even on dates before Opening Day.
function division(year, club) {
  if (club === 'MON' && year >= 1969 && year <= 2004) {
    if (year >= 1994) return ['ATL','FLO','MON','NYN','PHI'];
    const teams = ['CHN','MON','NYN','PHI','PIT','SLN'];
    if (year === 1993) teams.push('FLO');
    return teams;
  }
  if (club === 'TOR' && year >= 1977) {
    const teams = ['BAL','BOS','NYA','TOR', year < 1998 ? 'DET' : 'TBA'];
    if (year < 1994) teams.push('CLE','MIL');
    return teams;
  }
  return [];
}

function record(team, scored, allowed, result) {
  if (!team) return;
  team.rf += scored;
  team.ra += allowed;
  if (result > 0) team.w++;
  else if (result < 0) team.l++;
  else team.t++;
}

// One season's regular games, by official MMDD (inclusive). Both games of a
// doubleheader count. In 1981 the strike interrupted play after June 11.
export function standings(rows, year, club, through = '', half = '') {
  const season = Number(year);
  const teams = new Map(division(season, club).map(code =>
    [code, {code, w:0, l:0, t:0, rf:0, ra:0, pct:null, gb:0, rank:0}]));
  if (!teams.size || !rows) return [];
  for (const [date, away, home, a, h, forfeit] of rows) {
    if (through && date > through) continue;
    if (season === 1981 && half && (date <= '0611' ? '1' : '2') !== half) continue;
    // On a forfeit the recorded runs may not determine the winner.
    const result = forfeit === 'V' ? 1 : forfeit === 'H' ? -1 : a - h;
    record(teams.get(away), a, h, result);
    record(teams.get(home), h, a, -result);
  }

  const table = [...teams.values()];
  for (const team of table) {
    if (team.w + team.l) team.pct = team.w / (team.w + team.l);
  }
  // Use unrounded percentages for ranks. No postseason seeding tiebreakers.
  table.sort((a,b) => (b.pct ?? -1) - (a.pct ?? -1) ||
    (b.w - b.l) - (a.w - a.l) || a.code.localeCompare(b.code));
  const leader = table[0];
  table.forEach((team, i) => {
    if (team.pct === null) return;
    team.rank = i && team.pct === table[i-1].pct ? table[i-1].rank : i + 1;
    team.gb = ((leader.w - team.w) + (team.l - leader.l)) / 2;
  });
  return table;
}
