// Retrosheet uses home team for the ID, so always put Toronto's score first.
export function season(games, year) {
  const rows = games.filter(g => g.phase === 'WS' && g.year === String(year)
    && (g.home === 'TOR' || g.away === 'TOR')).sort((a,b) => a.seriesGame - b.seriesGame);
  const steps = [];
  let opponent, runs = 0, against = 0, wins = 0, losses = 0;
  for (const game of rows) {
    const home = game.home === 'TOR';
    const other = home ? game.away : game.home;
    const scored = home ? game.h : game.a, allowed = home ? game.a : game.h;
    if (opponent && opponent !== other || game.seriesGame !== steps.length + 1 ||
        wins === 4 || losses === 4 || game.forfeit || scored === allowed ||
        ![scored, allowed].every(n => Number.isInteger(n) && n >= 0)) return null;
    opponent = other;
    runs += scored;
    against += allowed;
    if (scored > allowed) wins++;
    else losses++;
    steps.push({ game, scored, allowed, runs, against, wins, losses });
  }
  if (wins !== 4 && losses !== 4) return null;
  return { year, opponent, steps, final: steps.at(-1), won: wins === 4 };
}

export function seriesQuiz(games, years) {
  if (!Array.isArray(years)) return null;
  const pair = years.map(y => season(games, y));
  if (pair.length !== 2 || !pair.every(Boolean) || pair[0].won === pair[1].won ||
      pair[0].final.runs === pair[1].final.runs) return null;
  return {
    pair,
    winner: pair.find(s => s.won),
    loser: pair.find(s => !s.won),
    limit: Math.max(...pair.map(s => s.steps.length))
  };
}

export function atGame({pair}, after, metric) {
  const cards = pair.map(series => {
    const current = series.steps[Math.min(series.steps.length, after) - 1];
    const values = metric === 'runs' ? [current.runs, current.against] : [current.wins, current.losses];
    return { series, current, values, complete: current === series.final };
  });
  const maximum = metric === 'runs' ? Math.max(...cards.flatMap(c => c.values)) : 4;
  return { cards, maximum };
}

export function readSeries(hash, limit) {
  const args = new URLSearchParams(hash.slice(1));
  const answer = args.get('seriesgame') === 'jays' && args.get('view') === 'answer';
  const n = Number(args.get('after'));
  return {
    answer,
    after: answer && Number.isInteger(n) && n >= 1 && n <= limit ? n : limit,
    metric: answer && args.get('metric') === 'runs' ? 'runs' : 'wins'
  };
}

export function seriesLink({answer, after, metric}, limit) {
  const url = '#seriesgame=jays&view=';
  if (!answer) return url + 'play';
  return url + 'answer' + (after < limit ? '&after=' + after : '') + (metric === 'runs' ? '&metric=runs' : '');
}
