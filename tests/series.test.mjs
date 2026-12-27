import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readGames } from '../web/model.mjs';
import { atGame, readSeries, seriesLink, season, seriesQuiz } from '../web/series-model.mjs';
import { settings } from '../web/settings.mjs';

const games = readGames(JSON.parse(fs.readFileSync(new URL('../web/games.json',import.meta.url))));
const quiz = seriesQuiz(games, settings.seriesYears);
const scores = (n, metric) => atGame(quiz, n, metric).cards.map(card => card.values);

test('Toronto played 13 games in the featured World Series, with runs and wins going opposite ways', () => {
  assert.deepEqual(quiz.pair.map(s => s.opponent), ['ATL','LAN']);
  assert.equal(quiz.winner.final.game.id, 'ATL199210240');
  assert.equal(quiz.loser.final.game.id, 'TOR202511010');
  assert.deepEqual(scores(1,'runs'), [[1,3],[11,4]]);
  assert.deepEqual(scores(5,'wins'), [[3,2],[3,2]]);
  assert.deepEqual(scores(6,'wins'), [[4,2],[3,3]]);
  assert.deepEqual(scores(7,'wins'), [[4,2],[3,4]]);
  assert.deepEqual(scores(7,'runs'), [[17,20],[34,26]]);
  assert.equal(quiz.winner.steps.filter(s => s.scored === s.allowed + 1).length, 4);
  assert.equal(atGame(quiz,7,'runs').maximum, 34);
  assert.equal(atGame(quiz,7,'wins').maximum, 4);
});

test('the game accepts different years and safely skips incomplete or contradictory pairs', () => {
  const other = seriesQuiz([...games].reverse(), [2025,1993]);
  assert.equal(other.winner.final.runs, 45);
  assert.equal(other.winner.final.against, 36);
  assert.equal(seriesQuiz(games, [1992,1993]), null);
  assert.equal(seriesQuiz(games, [1992,1995]), null);
  assert.equal(seriesQuiz(games), null);
  assert.equal(season(games.filter(g=>g.id!=='ATL199210240'), 1992), null);
  assert.equal(season(games.filter(g=>g.id!=='TOR199210200'), 1992), null);
  assert.equal(season(games.concat(quiz.loser.final.game), 2025), null);
});

test('only public totals and game number enter links. Unknown rounds never reveal a different answer', () => {
  for (const suffix of ['play','answer','answer&after=3&metric=runs']) {
    const url = '#seriesgame=jays&view=' + suffix;
    assert.equal(seriesLink(readSeries(url,7),7), url);
  }
  assert.deepEqual(readSeries('#seriesgame=jays&view=answer&after=0&metric=secret',7),
    {answer:true,after:7,metric:'wins'});
  assert.equal(readSeries('#seriesgame=unknown&view=answer',7).answer, false);
});
