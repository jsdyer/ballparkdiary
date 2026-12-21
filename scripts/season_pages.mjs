// Static season features share the archive's game reader, URLs and standings.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readGames, phases} from '../web/model.mjs';
import {standings, teamName} from '../web/standings.mjs';
import {divisionLink} from '../web/race.mjs';

const h = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const date = g => g.month + g.day;
const day = g => g.short.replace(', '+g.year,'');
const record = r => r.w+'–'+r.l;
const signed = n => n > 0 ? '+'+n : n < 0 ? '−'+Math.abs(n) : '0';
const link = (g, label) => `<a href="../../#game=${g.id}">${h(label)}</a>`;
const source = (g, label) => `<a href="${g.box}">${h(label)}</a>`;
const slug = ({club,year}) => (club==='MON' ? 'montreal-expos-' : 'toronto-blue-jays-')+year;

export function totals(games, club) {
  const line = {w:0,l:0,rf:0,ra:0};
  for (const g of games) {
    const [rf,ra] = g.home===club ? [g.h,g.a] : [g.a,g.h];
    if (rf===ra || g.forfeit) throw Error('Review season with a tie or forfeit '+g.id);
    line.rf+=rf;
    line.ra+=ra;
    line[rf>ra?'w':'l']++;
  }
  return line;
}

export function winStreak(games, club) {
  let length=0, best=0, finish=0;
  games.forEach((g,i)=>{
    length=totals([g],club).w ? length+1 : 0;
    if (length>best) { best=length; finish=i+1; }
  });
  return games.slice(finish-best,finish);
}

// These leads and questions are editorial. Verify the supporting records every build.
export const features = [
  {
    club:'MON', year:'1981', subject:'split season and playoffs', tagline:'Two races in one season',
    context:'news/1981-expos-phillies-nlds-recap', expected:[60,48,443,394],
    description:'Why did the 60–48 Expos reach the playoffs? Compare both halves of the 1981 NL East race and revisit the series with Philadelphia and Los Angeles.',
    answer:'Montréal finished 60–48, second in the full NL East standings. The strike split the season into two races. The Expos won the second half by half a game and met first-half winner Philadelphia in October.',
    question:'How did the Expos qualify?',
    story:({race})=>`The Expos won 30 games in each half. Their ${race('0611','30–25 start','1')} put them third. In the second half, a seven-game winning streak moved them from ${race('0919','2½ games behind St. Louis','2')} to ${race('0926','2½ ahead','2')}. They finished ${race('1004','30–23 to the Cardinals’ 29–23','2')}. One extra win with the same number of losses accounts for the half-game margin.`,
    finish:({game})=>`After two straight losses in Philadelphia, Montréal won the deciding game there ${game('PHI198110110','3–0')}. Another five-game series followed. The Dodgers broke a 1–1 tie in the ninth inning of ${game('MON198110190','Game 5 in Montréal')} to win the National League pennant.`,
  },
  {
    club:'MON', year:'1994', subject:'record at the strike', tagline:'From two back to six ahead',
    context:'postseason/history/1994', expected:[74,40,585,454],
    description:'Montréal stood 74–40 at the strike, six games ahead of Atlanta. See the July turnaround and all eleven games the Expos played in August 1994.',
    answer:'The Expos were 74–40, six games ahead of Atlanta in the NL East, when play stopped on August 11. Montréal won 20 of its last 23 games. The strike ended the season before the playoffs.',
    question:'When did Montréal pull ahead?',
    story:({race,game})=>`On ${race('0717','July 17')} the Expos were 54–37, two games behind Atlanta. The next eight games were all wins. Both clubs were ${race('0721','57–37 on July 21')}. Montréal beat the Dodgers ${game('MON199407220','8–2 the next day')} while Atlanta lost twice. Four days later, the Expos closed the streak with a ${game('ATL199407260','5–3 win in Atlanta')} for a ${race('0726','3½-game lead')}.`,
    finish:({game})=>`The Expos won nine games in August and lost two. Five wins came by a single run, including ${game('PIT199408090','a 4–3 win in Pittsburgh')}. Their six-game winning streak ended with ${game('PIT199408110','a 4–0 loss')} on the last day of play.`,
  },
  {
    club:'TOR', year:'1992', subject:'record and World Series', tagline:'Four wins by one run each',
    context:'video/92-ws-gm-6-blue-jays-win-it-c5352951', expected:[96,66,780,682],
    description:'Toronto went 96–66, then won the 1992 World Series despite scoring fewer runs than Atlanta. Compare all six scores and open the box scores.',
    answer:'The Blue Jays went 96–66 and beat Atlanta in six games for their first World Series title. Every Toronto win in the Series was by one run, even though Atlanta outscored Toronto 20–17 overall.',
    question:'How close was the division race?',
    story:({race,game})=>`Toronto went 14–16 in August. Its lead over Baltimore shrank from ${race('0731','4½ games')} to ${race('0831','1½ games')}. By ${race('0930','September 30')} Milwaukee was the nearest challenger, 2½ back. The Jays swept Detroit in the last three games, including a ${game('TOR199210030','3–1 win on October 3')}, to finish four clear of the Brewers.`,
    finish:({game})=>`Toronto erased a five-run deficit to win ${game('OAK199210110','Game 4 in Oakland')} in 11 innings. Against Atlanta, three consecutive one-run wins made it 3–1 in games. Atlanta’s ${game('TOR199210220','7–2 win')} in Game 5 alone gave the Braves a bigger margin than all four Jays wins combined. The title came in another 11-inning game, ${game('ATL199210240','4–3 in Atlanta')}.`,
  },
  {
    club:'TOR', year:'1993', subject:'record and World Series', tagline:'Nine wins broke a tie',
    context:'news/craziest-finishes-in-world-series-history', expected:[95,67,847,742],
    description:'The 95–67 Blue Jays won the 1993 World Series. Trace the September streak and the late innings that decided Games 4 and 6 against Philadelphia.',
    answer:'Toronto finished 95–67 and won its second straight World Series. A nine-game winning streak in September turned a tie with the Yankees into a five-game lead. Joe Carter’s three-run home run ended Game 6 against Philadelphia.',
    question:'What changed in September?',
    story:({race,game})=>`An Oakland sweep left Toronto and New York ${race('0909','tied at 78–63 on September 9')}. The Jays swept California, Detroit and Minnesota, then beat Boston. The last two wins were shutouts, ${game('MIN199309190','10–0 in Minnesota')} and ${game('TOR199309210','5–0 at home')}. By ${race('0921','September 21')} the Yankees were 83–69 and Toronto was 87–63.`,
    finish:({game})=>`Toronto won all three games in Chicago. Against Philadelphia, two late rallies stand out. Six runs in the eighth turned a 14–9 deficit into a ${game('PHI199310200','15–14 win in Game 4')}. In ${game('TOR199310230','Game 6')}, Philadelphia scored five in the seventh. Toronto trailed 6–5 in the ninth when Carter ended the Series, 8–6.`,
  }
];

function more(except) {
  return features.filter(f=>f!==except).map(f=>
    `<a href="${except?'../':'./seasons/'}${slug(f)}/"><strong>${f.year} ${f.club==='MON'?'Expos':'Blue Jays'}</strong> ${h(f.tagline)}</a>`).join('');
}

function outcome(g,club) {
  const r=totals([g],club);
  return `<a class="result ${r.w?'win':'loss'}" href="../../#game=${g.id}" title="${h(g.full)}">
    <span>${h(day(g))}</span><b>${r.w?'W':'L'} ${r.rf}–${r.ra}</b>
    <span>${g.home===club?'vs '+g.away:'at '+g.home}${g.innings>9?' · '+g.innings+' inn.':''}</span></a>`;
}

function gameStrip(group,club) {
  return `<div class="strip">${group.map(g=>outcome(g,club)).join('')}</div>`;
}

export function render(f, gamesData, standingsData) {
  const {year,club}=f, title=year+' '+teamName(club,year), division=club==='TOR'?'AL East':'NL East';
  const rows=standingsData.seasons[year];
  const games=readGames({...gamesData,games:gamesData.games.filter(r=>r[0].slice(3,7)===year &&
    (r[0].slice(0,3)===club || r[1]===club))});
  const reg=games.filter(g=>g.phase==='REG'), post=games.filter(g=>g.phase!=='REG');
  const board=(through='',half='')=>standings(rows,year,club,through,half);
  const own=table=>table.find(t=>t.code===club);
  const all=totals(reg,club), final=own(board());
  if (!['w','l','rf','ra'].every((key,i)=>all[key]===final[key] && final[key]===f.expected[i]) ||
    gamesData.retrieved!==standingsData.retrieved || !gamesData.notice || gamesData.notice!==standingsData.notice)
    throw Error('Review season data for '+title);
  const split=year==='1981';
  const half=d=>split?(d<='0611'?'1':'2'):'';
  const race=(d,label,part=half(d))=>`<a href="../../${divisionLink(club,year,d,part)}">${h(label)}</a>`;
  const game=(id,label)=>link(games.find(g=>g.id===id),label);
  const streak=winStreak(reg,club), start=streak[0], end=streak.at(-1), run=totals(streak,club);
  const months=[...new Set(reg.map(g=>g.month))].map(month=>{
    const chunk=reg.filter(g=>g.month===month), monthLine=totals(chunk,club);
    const d=date(chunk.at(-1)), table=board(d,half(d)), r=own(table);
    const margin=r.rank>1?r.gb+' back':table[1].rank===1?'Tied':table[1].gb+' ahead';
    const bars=chunk.map(g=>totals([g],club).w?'<i></i>':'<i class="defeat"></i>').join('');
    return `<tr><th scope="row">${race(d,day(chunk.at(-1)))}</th><td>${record(monthLine)}</td>
      <td class="ribbon" aria-hidden="true"><div>${bars}</div></td><td>${record(r)}</td><td>${margin}</td></tr>`;
  }).join('');
  const playoffs=[...new Set(post.map(g=>g.phase))].map(name=>{
    const series=post.filter(g=>g.phase===name), opponent=series[0].home===club?series[0].away:series[0].home;
    const line=totals(series,club);
    return `<h3>${phases[name]} · ${h(teamName(opponent,year))}</h3>
      <p>${club} ${line.w>line.l?'won':'lost'} ${record(line)} in games. Runs scored ${line.rf}, allowed ${line.ra}.</p>${gameStrip(series,club)}`;
  }).join('');
  const sourceGame=post.at(-1) || reg.at(-1);
  const url='https://coolcode.ca/ballparkdiary/seasons/'+slug(f)+'/';
  const headline=h(title+' '+f.subject+' · CoolCode');
  return `<!doctype html>
<html lang="en-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${headline}</title><meta name="description" content="${h(f.description)}">
<link rel="canonical" href="${url}"><meta name="referrer" content="no-referrer">
<meta property="og:title" content="${headline}"><meta property="og:type" content="article">
<meta property="og:description" content="${h(f.answer)}"><meta property="og:url" content="${url}">
<link rel="icon" href="../../ball.svg" type="image/svg+xml"><link rel="stylesheet" href="../../season.css">
</head><body>
<a class="skip" href="#main">Skip to season</a>
<header><a href="https://coolcode.ca/">CoolCode.ca</a><a href="../../">Ballpark Diary</a><a href="#sources">Sources</a></header>
<main id="main">
<div class="hero"><div><span class="label">${division} · Season review</span>
<h1>${h(title)}</h1><p>${h(f.answer)}</p>
<p data-coolcode-commitments><small>No CoolCode account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></small></p></div>
<div class="score"><span class="label">Regular season</span><strong>${record(all)}</strong>
<dl><dt>Runs scored</dt><dd>${all.rf}</dd><dt>Runs allowed</dt><dd>${all.ra}</dd><dt>Difference</dt><dd>${signed(all.rf-all.ra)}</dd></dl>
${race(date(reg.at(-1)),'Full standings','')}</div></div>
<p class="credit">${h(gamesData.notice)}</p>
<section class="sheet"><h2>${h(f.question)}</h2><p>${f.story({race,game})}</p>
<table><caption>${division} standings after each month’s last ${club} game</caption>
<thead><tr><th scope="col">Date</th><th scope="col">Month</th><th class="ribbon" scope="col">Wins and losses in order</th>
<th scope="col">${split?'Half':'Season'}</th><th scope="col">Gap</th></tr></thead><tbody>${months}</tbody></table>
<p class="key">Records show wins–losses. <span class="ribbon">Green bars show wins. Short red bars show losses. </span>${split?'The race reset after June 11. No games were played in July. ':''}Open a date to move through the standings day by day.</p></section>
<section><h2>${streak.length} straight wins</h2>
<p>The longest regular-season winning streak ran from ${link(start,day(start))} to ${link(end,day(end))}. ${club} outscored opponents ${run.rf}–${run.ra} over those games.</p>
<p class="hint">Select a scorecard for the inning totals and starters. Each score shows ${club} first.</p>${gameStrip(streak,club)}</section>
<section><h2>${post.length?'October game by game':'The last eleven games'}</h2>
<p>${f.finish({game})}</p>${post.length?playoffs:gameStrip(reg.filter(g=>g.month==='08'),club)}</section>
<section id="sources"><h2>Check the record</h2>
<p>By Jeffrey Dyer · Retrosheet data retrieved ${h(gamesData.retrieved)}. Use the home team, date and game number on a scorecard to find its log entry. Fields 10 and 11 give visiting and home runs. Doubleheaders count twice. Suspended games use the final score on the start date. Season totals exclude the playoffs.</p>
<p>Standings rank clubs by winning percentage. The gap compares the club with the division leader, or with the runner-up when the club leads. Subtract losses from wins for each club and halve the difference. ${split?'The full-season table combines both halves for comparison. ':''}<a href="../../#method">Full method</a></p>
<p><a href="https://www.retrosheet.org/gamelogs/gl${year}.zip">${year} regular games (ZIP)</a> · <a href="https://www.retrosheet.org/gamelogs/index.html">Retrosheet game logs</a> · ${source(sourceGame,'Final game box score')} · <a href="https://www.mlb.com/${f.context}">MLB season context</a> · <a href="https://www.retrosheet.org/notice.txt">Reuse terms</a></p></section>
<nav aria-label="More seasons"><h2>More seasons</h2>${more(f)}</nav>
</main><footer><a href="../../">Search Ballpark Diary</a><a href="https://coolcode.ca/report/?tool=ballparkdiary">Report an issue</a></footer></body></html>`;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const stage=process.argv[2], read=name=>JSON.parse(readFileSync(join(stage,name),'utf8'));
  const games=read('games.json'), archive=read('standings.json');
  const root=join(stage,'seasons');
  mkdirSync(root);
  for (const f of features) {
    const dir=join(root,slug(f));
    mkdirSync(dir);
    writeFileSync(join(dir,'index.html'),render(f,games,archive));
  }
  process.stdout.write(`<nav class="season-links" aria-label="Season reviews"><h2>Four seasons to revisit</h2>${more()}</nav>`);
}
