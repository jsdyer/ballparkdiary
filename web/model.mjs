const fmt = new Intl.DateTimeFormat('en-CA', {
  year:'numeric', month:'long', day:'numeric', weekday:'long', timeZone:'UTC'
});
const brief = new Intl.DateTimeFormat('en-CA', {
  year:'numeric', month:'short', day:'numeric', timeZone:'UTC'
});
const number = new Intl.NumberFormat('en-CA');
export const format = n => number.format(n);
export const folded = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'');
export const isoDate = raw => raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6,8);

export function parseLine(line) {
  const tokens = line.match(/\(\d+\)|\d|x/g);
  if (!tokens || tokens.join('') !== line) throw Error('Invalid line score');
  return tokens.map(t => t === 'x' ? t : Number(t.replace(/[()]/g,'')));
}

export const phases = {
  REG:'Regular season', WC:'Wild Card', DS:'Division Series',
  LCS:'League Championship Series', WS:'World Series'
};

export function phaseTitle(g) {
  if (g.phase==='REG') return phases.REG;
  const league = g.home==='MON' || g.away==='MON' ? 'NL' : 'AL';
  const prefix = g.phase==='LCS' ? (league==='NL'?'National ':'American ') : league+' ';
  return (g.phase==='WS'?'':prefix)+phases[g.phase]+' · Game '+g.seriesGame;
}

export function readGames({players, parks, games}) {
  const searchIndex = players.map(folded);
  return games.map(row => {
    const [id, away, park, light, a, h, ah, hh, ae, he, crowd, minutes, lineA, lineH, completed, names, phase='REG', seriesGame=0, forfeit='', homeFirst=false] = row;
    const home = id.slice(0,3), raw = id.slice(3,11), leg = Number(id.at(-1));
    const iso = isoDate(raw), day = new Date(iso+'T12:00:00Z'), year = raw.slice(0,4);
    const suffix = leg ? ' · Game '+leg : '';
    const starters = names.map(i => players[i]);
    const lines = [parseLine(lineA), parseLine(lineH)];
    return {
      id, away, home, park, phase, seriesGame, forfeit, homeFirst, venue:parks[park].join(', '), light, a, h, crowd, minutes,
      hits:[ah,hh], errors:[ae,he], lines, innings:lines[0].length,
      leg, iso, year, month:raw.slice(4,6), day:raw.slice(6,8), weekday:day.getUTCDay(),
      full:fmt.format(day)+suffix, short:brief.format(day)+suffix,
      completion:completed ? brief.format(new Date(isoDate(completed)+'T12:00:00Z')) : '',
      pitchers:starters.slice(0,2), batting:[starters.slice(2,11), starters.slice(11)],
      starters:names.map(i => searchIndex[i]),
      box:'https://www.retrosheet.org/boxesetc/'+year+'/B'+raw.slice(4)+leg+home+year+'.htm',
      chart:'https://coolcode.ca/charttimemachine/#date='+iso
    };
  });
}

export function search(games, f, diary = new Set()) {
  const query = folded(f.player || '');
  const scores = [f.runs,f.second].filter(value=>value!==undefined && value!=='').map(Number);
  return games.filter(g => {
    if (f.saved && !diary.has(g.id)) return false;
    const pair = [g.away,g.home];
    if (f.club === 'both' ? !pair.includes('TOR') || !pair.includes('MON') : f.club && !pair.includes(f.club)) return false;
    if (f.phase==='post' ? g.phase==='REG' : f.phase && g.phase!==f.phase) return false;
    if (f.other && !pair.includes(f.other)) return false;
    if (['year','month','day','park','light'].some(k=>f[k] && f[k]!==g[k])) return false;
    if (f.weekday === 'weekend' ? ![0,6].includes(g.weekday) : f.weekday && g.weekday !== Number(f.weekday)) return false;
    if (scores.length===1 && ![g.a,g.h].includes(scores[0])) return false;
    if (scores.length===2 && !(scores[0]===g.a && scores[1]===g.h || scores[0]===g.h && scores[1]===g.a)) return false;
    switch (f.result) {
      case 'close': if (Math.abs(g.a-g.h)!==1) return false; break;
      case 'home': if (g.h<=g.a) return false; break;
      case 'away': if (g.a<=g.h) return false; break;
      case 'tie': if (g.a!==g.h) return false; break;
      case 'shutout': if (Math.min(g.a,g.h)!==0) return false; break;
      case 'TOR': case 'MON': if ((g.a>g.h ? g.away : g.h>g.a ? g.home : '')!==f.result) return false; break;
    }
    const scheduled = g.leg && ['2020','2021'].includes(g.year) && !g.completion ? 7 : 9;
    if (f.length==='long' && g.innings<=scheduled || f.length==='nine' && g.innings!==9 ||
        f.length==='short' && g.innings>=9 || f.length==='double' && !g.leg) return false;
    return !query || g.starters.some(name => name.includes(query));
  });
}

export function leadNote(g) {
  const [a,h] = g.lines, diff = Math.sign(g.a-g.h);
  if (g.forfeit) return 'Win awarded to '+(g.forfeit==='H'?g.home:g.away)+' by forfeit. The line shows runs scored on the field.';
  if (!diff) return 'Tied after '+g.innings+' innings.';
  let balance = 0, edge = 0, behind = 0;
  for (let i=0; i<g.innings; i++) {
    const frame=[a[i]==='x'?0:a[i],h[i]==='x'?0:-h[i]];
    if (g.homeFirst) frame.reverse();
    for (const runs of frame) {
      const before = balance;
      balance += diff*runs;
      if (before<=0 && balance>0) edge=i+1;
      behind=Math.min(balance,behind);
    }
  }
  const winner = diff>0 ? g.away : g.home;
  return winner+' took the lead for good in inning '+edge+'.'+
    (behind<0?' The largest deficit it erased was '+(-behind)+(behind===-1?' run.':' runs.'):'');
}

export function diaryFrom(raw, validIds) {
  try {
    const entries = JSON.parse(raw);
    return new Set(Array.isArray(entries) ? entries.filter(id=>validIds.has(id)) : []);
  } catch {return new Set()}
}

export function sampleGames(examples, index) {
  return examples.filter(example=>example.label && index.has(example.id));
}
