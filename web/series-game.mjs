import { teamName } from './standings.mjs';
import { atGame, readSeries, seriesLink, seriesQuiz } from './series-model.mjs';

const $ = id => document.getElementById('series-' + id);
const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const score = (a, b) => a + '–' + b;
function link(label, url) {
  const a = node('a', label);
  a.href = url;
  return a;
}

function card({ series, current, values, complete }, maximum, metric) {
  const { year, steps, won, opponent } = series;
  const name = teamName(opponent, year);
  const box = node('article', null, 'sg-card');
  const top = node('h3', year);
  top.append(node('span', complete ? (won ? 'Jays won' : 'Jays lost') : 'After game ' + current.game.seriesGame));
  box.append(top);
  for (const [index, value] of values.entries()) {
    const row = node('div', null, 'sg-row');
    const bar = node('i');
    bar.style.width = (100 * value / maximum) + '%';
    const team = node('span', index ? name : 'Toronto Blue Jays');
    team.append(bar);
    const number = node('b', value);
    number.setAttribute('aria-label', value + ' ' + metric);
    row.append(team, number);
    box.append(row);
  }
  const strip = node('div', null, 'sg-scores');
  for (const step of steps) {
    const {game, scored, allowed} = step;
    const hidden = game.seriesGame > current.game.seriesGame;
    const won = scored > allowed;
    const title = 'Game ' + game.seriesGame + ' · ' + game.short + ' · Toronto ' + score(scored,allowed) + ' vs ' + name;
    const tile = hidden ? node('span','–') : link(won ? 'W' : 'L', '#game=' + game.id);
    if (!hidden) {
      tile.append(node('span', score(scored, allowed)));
      tile.title = title;
      tile.setAttribute('aria-label', 'Open scorecard · ' + title);
      tile.className = won ? 'sg-win' : 'sg-loss';
    } else tile.setAttribute('aria-hidden','true');
    strip.append(tile);
  }
  box.append(strip);
  return box;
}

function evidence({ year, opponent, steps }) {
  const row = node('div');
  row.append(node('b', year + ' vs ' + teamName(opponent, year)));
  for (const { game } of steps) row.append(link(game.short, game.box));
  return row;
}

export function mountSeriesGame(games, { seriesYears }, retrieved) {
  const quiz = seriesQuiz(games, seriesYears);
  if (!quiz) return;
  const { pair, limit, winner, loser } = quiz;
  const panel = document.getElementById('seriesgame');
  const question = $('question').textContent;
  let state;
  function draw() {
    const { after, metric } = state;
    const { cards, maximum } = atGame(quiz, after, metric);
    $('wins').setAttribute('aria-pressed', metric === 'wins');
    $('runs').setAttribute('aria-pressed', metric === 'runs');
    for (const [i, button] of [...$('progress').querySelectorAll('button')].entries())
      button.setAttribute('aria-pressed', i + 1 === after);
    $('cards').replaceChildren(...cards.map(c => card(c, maximum, metric)));
    const [first, other] = cards.map(c => c.current);
    const shared = after < limit && first.wins === other.wins && first.losses === other.losses;
    const hint = shared ? 'Toronto was ' + score(first.wins, first.losses) + ' both years after Game ' + after + '. ' : '';
    $('note').textContent = hint + 'Toronto’s score first. W = win, L = loss. Open a score for the innings.';
    $('status').textContent = '';
  }
  function show(guess) {
    const { answer } = state;
    panel.classList.toggle('sg-answer', answer);
    $('answer').hidden = $('result').hidden = $('again').hidden = !answer;
    $('picks').hidden = answer;
    $('status').textContent = '';
    $('proof').open = false;
    $('copy').textContent = answer ? 'Copy this view' : 'Copy quiz link';
    $('question').textContent = answer ? winner.final.runs + ' runs won it in ' + winner.year : question;
    if (answer) {
      const feedback = !guess ? '' : guess === winner ? 'Correct! ' : 'You picked ' + guess.final.runs + '. ';
      $('result').textContent = feedback + 'Toronto won ' + score(winner.final.wins, winner.final.losses) +
        ' with ' + winner.final.runs + ' runs. In ' + loser.year + ', ' + loser.final.runs +
        ' runs still meant a ' + score(loser.final.wins, loser.final.losses) + ' loss.';
      draw();
    }
  }
  function update(override, guess) {
    Object.assign(state, override);
    history.replaceState(null, '', seriesLink(state, limit));
    if ('answer' in override) {
      show(guess);
      $(state.answer ? 'result' : 'question').focus({preventScroll:true});
      if (state.answer) panel.scrollIntoView({block:'start'});
      else window.scrollTo(0,0);
    } else draw();
  }

  for (const series of pair) {
    const pick = node('button');
    pick.append(node('strong', series.final.runs), node('span', 'runs'));
    pick.onclick = () => update({ answer:true, metric:'wins', after:limit }, series);
    $('picks').append(pick);
  }
  $('progress').append(node('span', 'Game'));
  for (let n = 1; n <= limit; n++) {
    const btn = node('button', n === limit ? 'Final' : n);
    btn.setAttribute('aria-label', n === limit ? 'Final totals' : 'Totals after game ' + n);
    btn.onclick = () => update({ after:n });
    $('progress').append(btn);
  }
  for (const metric of ['wins','runs']) $(metric).onclick = () => update({ metric });
  $('again').onclick = () => update({ answer:false });
  $('edition').textContent = 'World Series game logs · Retrosheet · Retrieved ' + retrieved;
  $('sources').replaceChildren(...pair.map(evidence));
  $('copy').onclick = async () => {
    const url = new URL(seriesLink(state, limit), location.href);
    try {
      await navigator.clipboard.writeText(url.href);
      $('status').textContent = 'Copied!';
    } catch {
      $('status').replaceChildren(link('Open link to copy', url.href));
    }
  };
  function visit(event) {
    const deep = location.hash.startsWith('#seriesgame=');
    const legacy = /^#(game|standings|rematch)=/.test(location.hash) || location.hash === '#modes';
    if (state && !deep && !legacy && location.hash) return;
    panel.hidden = legacy;
    if (location.hash === '#modes') document.getElementById('modes').scrollIntoView();
    $('open').hidden = !panel.hidden;
    if (panel.hidden) return;
    state = readSeries(location.hash, limit);
    show();
    // On arrival leave room for site search. Only reset an in-page jump.
    if (deep && event) window.scrollTo(0,0);
  }
  window.addEventListener('hashchange', visit);
  visit();
}
