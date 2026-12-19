import {standings,teamName} from './standings.mjs';
import {isoDate} from './model.mjs';

const $ = id => document.getElementById(id);
const label = (id, text) => { $(id).textContent=text };
const nice = new Intl.DateTimeFormat('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const oneDay=86400000;
const toISO = t => new Date(t).toISOString().slice(0,10);
export const divisionLink=(club,year,date='',half='')=>
  '#standings='+club+'-'+year+(date?'-'+date:'')+(half?'-'+half:'');

function drawTable(rows,year,club) {
  const body=document.createDocumentFragment();
  for(const s of rows) {
    const tr=document.createElement('tr'), head=document.createElement('th');
    if (s.code===club) tr.className='focus-club';
    head.scope='row';
    head.textContent=(s.rank||'–')+'  '+teamName(s.code,year);
    tr.append(head);
    const pct=s.pct===null?'–':s.pct.toFixed(3).replace(/^0/,'');
    const gb=s.rank>1 ? s.gb : '–';
    for (const n of [s.w,s.l,s.t,pct,gb,s.rf,s.ra]) tr.insertCell().textContent=n;
    body.append(tr);
  }
  $('standings-body').replaceChildren(body);
}

export function raceView(games,retrieved,seeSeason) {
  const club=$('stand-club'), season=$('stand-year'), date=$('stand-date'), half=$('stand-half');
  const slider=$('timeline'), finish=$('finish');
  const years={};
  for (const code of ['MON','TOR']) {
    years[code]=[...new Set(games.filter(g=>g.home===code||g.away===code).map(g=>g.year))].sort().reverse();
  }
  let source, request, cards=[], first, last, active=false, target;
  const read=async()=>{
    const response=await fetch(new URL('./standings.json',import.meta.url));
    if (!response.ok) throw Error('Missing standings');
    const data=await response.json();
    if (data.retrieved!==retrieved || Object.keys(data.seasons).length!==new Set(games.map(g=>g.year)).size)
      throw Error('Mismatched results edition');
    return data.seasons;
  };

  function update() {
    const through=date.value.slice(5).replace('-',''), code=club.value, year=season.value;
    const rows=standings(source[year],year,code,through,half.value);
    drawTable(rows,year,code);
    const heading=(code==='TOR'?'AL':'NL')+' East';
    label('division',heading+(half.value==='1'?' · First half':half.value==='2'?' · Second half':''));
    const day=nice.format(date.valueAsNumber);
    label('as-of',(date.value===date.max?'Final · ':'Through ')+day);
    slider.value=(date.valueAsNumber-first)/oneDay;
    slider.setAttribute('aria-valuetext',day);
    $('day-prev').disabled=date.value===date.min;
    $('day-next').disabled=finish.disabled=date.value===date.max;
    finish.textContent=half.value==='1'?'End of first half':'End of season';
    const notes={
      '1981':'The strike split the season. Use the half-season tables to see the two division races.',
      '1994':'August 11 was the last day of play before the strike. There were no playoffs.',
      '2020':'The shortened regular season lasted 60 games for Toronto.',
    };
    const tied=year==='2025' && code==='TOR' && date.value===date.max;
    label('season-context',tied?'Toronto and New York finished 94–68. Toronto won the division tiebreaker.':notes[year]||'');
    const past=cards.filter(g=>g.iso<=date.value).slice(-10);
    label('recent-title',code+' · '+(past.length?'Last '+past.length+(past.length===1?' game':' games'):'No games yet'));
    $('recent').replaceChildren(...past.map(g=>{
      const a=document.createElement('a');
      const margin=(code===g.home?1:-1)*(g.a===g.h?0:g.h-g.a);
      const result=margin>0?'W':margin<0?'L':'T';
      const name=g.short+' · '+g.away+' '+g.a+' at '+g.home+' '+g.h;
      a.title=name;
      a.setAttribute('aria-label',name+' · '+result);
      a.textContent=result;
      a.className='outcome '+result;
      a.href='#game='+g.id;
      return a;
    }));
    $('recent-help').hidden=!past.length;
    $('season-link').onclick=()=>seeSeason(code,year,past.at(-1)?.id);
    const hash=divisionLink(code,year,through,half.value);
    $('stand-permalink').href=hash;
    $('season-source').href='https://www.retrosheet.org/gamelogs/gl'+year+'.zip';
    if (active && location.hash!==hash) history.replaceState(null,'',hash);
  }

  function selectSeason(year,through='',split='') {
    const code=club.value;
    const options=years[code];
    season.replaceChildren(...options.map(y=>new Option(y,y)));
    if(options.includes(year)) season.value=year;
    year=season.value;
    $('split').hidden=year!=='1981';
    half.value=year==='1981'?split:'';
    if (!half.value) half.value='';
    const records=source[year].filter(([d])=>!half.value || (d<='0611'?'1':'2')===half.value);
    date.min=isoDate(year+records[0][0]);
    date.max=isoDate(year+records.at(-1)[0]);
    first=Date.parse(date.min);
    last=Date.parse(date.max);
    slider.max=(last-first)/oneDay;
    date.value=through?isoDate(year+through):date.max;
    if(!date.validity.valid || !date.value) date.value=date.max;
    cards=games.filter(g=>g.year===year && g.phase==='REG' && g.iso>=date.min && g.iso<=date.max &&
        (g.home===code || g.away===code));
    update();
  }

  club.onchange=season.onchange=()=>selectSeason(season.value);
  half.onchange=()=>selectSeason(season.value,'',half.value);
  date.onchange=()=>{
    if(!date.value || !date.validity.valid) date.value=toISO(first+Number(slider.value)*oneDay);
    update();
  };
  function move(t) {
    date.value=toISO(Math.min(last,Math.max(first,t)));
    update();
  }
  slider.oninput=()=>move(first+Number(slider.value)*oneDay);
  $('day-prev').onclick=()=>move(date.valueAsNumber-oneDay);
  $('day-next').onclick=()=>move(date.valueAsNumber+oneDay);
  finish.onclick=()=>move(last);

  async function open(value) {
    target=value;
    active=true;
    $('stand-data').hidden=$('retry').hidden=true;
    for(const el of [club,season,half,date,finish]) el.disabled=true;
    label('stand-message','Opening regular-season results…');
    try {
      source=await (request??=read());
      if(!active || target!==value) return;
      const parts=/^(TOR|MON)-(\d{4})(?:-(\d{4})(?:-([12]))?)?$/.exec(value);
      const valid=parts && years[parts[1]].includes(parts[2]);
      club.value=valid?parts[1]:'MON';
      for(const el of [club,season,half,date,finish]) el.disabled=false;
      selectSeason(valid?parts[2]:'1994',valid?parts[3]:'',valid?parts[4]:'');
      label('stand-message',valid?'':'Season unavailable. Showing Montréal in 1994.');
      $('stand-data').hidden=false;
    } catch {
      request=null;
      label('stand-message','Standings could not load. The game archive is still available.');
      $('retry').hidden=false;
    }
  }
  $('retry').onclick=()=>open(target);
  return {open, close:()=>{active=false}};
}
