import { mountSeriesGame } from './series-game.mjs';
import { mountRematch } from './rematch.mjs';
import { readGames, format, search, diaryFrom, sampleGames, leadNote, phaseTitle } from './model.mjs';
import { raceView, divisionLink } from './race.mjs';
import { teamName as team } from './standings.mjs';
import { settings } from './settings.mjs';

const $ = id => document.getElementById(id);
const label = (id, text) => { $(id).textContent=text; };
const node = (tag, text) => {
  const element=document.createElement(tag);
  if (text!==undefined) element.textContent=text;
  return element;
};
const key='coolcode:ballparkdiary:games';
const storageError='Saving is blocked in this browser. Your list is available in this tab until reload.';
const codes = (values) => [...new Set(values)].sort();
const byName = (a,b) => a[1].localeCompare(b[1],'en');


function filters(games, data) {
  const add = (id,value,title=value) => $(id).add(new Option(title,value));
  for (const year of codes(games.map(g=>g.year)).reverse()) add('year',year);
  for (const m of codes(games.map(g=>g.month))) {
    const name=new Date(2000,Number(m)-1,1).toLocaleString('en-CA',{month:'long'});
    add('month',m,name);
  }
  for (const day of codes(games.map(g=>g.day))) add('day',day,Number(day));
  const parks=Object.entries(data.parks).map(([id,[name,city]])=>[id,city+' · '+name]).sort(byName);
  for (const [id,title] of parks) add('park',id,title);
  const teams=codes(games.flatMap(g=>[g.away,g.home])).map(id=>[id,team(id)]).sort(byName);
  for (const [id,title] of teams) add('other',id,title);
  const scores=[...new Set(games.flatMap(g=>[g.a,g.h]))].sort((a,b)=>a-b);
  for (const n of scores) {add('runs',n);add('second',n)}
  ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].forEach((name,i)=>add('weekday',i,name));
}

function lineScore(g) {
  const header=node('tr');
  for (const title of ['Club', ...g.lines[0].map((_,i)=>i+1),'R','H','E']) {
    const cell=node('th',title);
    cell.scope='col';
    header.append(cell);
  }
  const body=node('tbody'), head=node('thead');
  head.append(header);
  [g.away, g.home].forEach((code,i)=>{
    const row=node('tr'), first=node('th',code);
    first.scope='row';
    row.append(first);
    for (const n of [...g.lines[i],i?g.h:g.a,g.hits[i],g.errors[i]]) row.append(node('td',n));
    body.append(row);
  });
  $('line').replaceChildren(head,body);
  $('scroll').scrollLeft=0;
  label('moment', leadNote(g));
}

function clubOf(g) {
  if (g.home==='MON' || g.away==='MON') {
    if (g.home!=='TOR' && g.away!=='TOR' || $('club').value==='MON') return 'MON';
  }
  return 'TOR';
}

function fillTicket(g,series) {
  label('phase-label',phaseTitle(g));
  $('series').hidden=g.phase==='REG';
  if (g.phase!=='REG') {
    const links=series.get(g.year+g.phase).map(item=>{
      const a=node('a',item.seriesGame);
      a.setAttribute('aria-label','Game '+item.seriesGame+' · '+item.short);
      a.href='#game='+item.id;
      if (item.id===g.id) a.setAttribute('aria-current','true');
      return a;
    });
    $('series').replaceChildren(node('span','Series'),...links);
  }
  const code=clubOf(g);
  $('from-game').href=divisionLink(code,g.year,g.phase==='REG'?g.month+g.day:'');
  label('from-game',(code==='TOR'?'AL':'NL')+' East · '+(g.phase==='REG'?'that day':'final standings'));
  $('music').hidden=g.iso>'2000-11-13';
  label('game-date',g.full);
  label('park-name',g.venue);
  label('permalink',g.id);
  $('permalink').href='#game='+g.id;
  $('permalink').setAttribute('aria-label','Game link for '+g.id);
  label('away',team(g.away,g.year));
  label('home',team(g.home,g.year));
  label('away-runs',g.a);
  label('home-runs',g.h);
  label('attendance',g.crowd?format(g.crowd):'Unavailable');
  label('duration',Math.floor(g.minutes/60)+' h '+g.minutes%60+' m');
  label('start',g.light==='N'?'Night':'Day');
  const notes=[];
  if (g.completion) {
    notes.push('Completed on '+g.completion+'. The date above is the start.');
    if (g.crowd) notes.push('Retrosheet lists '+format(g.crowd)+' in the game log without saying how many people attended on each date.');
  }
  if (g.homeFirst) notes.push('The listed home club batted first in this relocated game.');
  if (g.leg && ['2020','2021'].includes(g.year) && !g.completion) notes.push('Seven innings were scheduled for this doubleheader game.');
  $('suspension').hidden=!notes.length;
  label('suspension',notes.join(' '));
  if (g.id==='BOS202406260') {
    const tickets=node('a','June 26 tickets');
    tickets.href='https://www.mlb.com/redsox/press-release/press-release-tonight-s-red-sox-blue-jays-game-suspended';
    tickets.rel='noreferrer';
    const evening=node('a','evening game');
    evening.href='#game=BOS202408260';
    $('suspension').append(' ',tickets,' were valid for the August 26 afternoon resumption. The ',evening,' has its own attendance figure.');
  }
  $('music').href=g.chart;
  $('box').href=g.box;
  lineScore(g);
  $('rosters').replaceChildren(...g.batting.map((lineup,i)=>{
    const col=node('section'), list=node('ol');
    list.append(...lineup.map(name=>node('li',name)));
    col.append(node('h3',team(i?g.home:g.away,g.year)), node('p','Pitcher · '+g.pitchers[i]),list);
    return col;
  }));
}

function start(data) {
  const games=readGames(data), index=new Map(games.map(g=>[g.id,g]));
  const size=settings.pageSize;
  const postseason=games.filter(g=>g.phase!=='REG'), series=new Map();
  for (const g of postseason) {
    const id=g.year+g.phase;
    if (!series.has(id)) series.set(id,[]);
    series.get(id).push(g);
  }
  let saved=new Set(), matches=games, current=0, page=0, onlySaved=false;
  try {saved=diaryFrom(localStorage.getItem(key),index)}
  catch {label('storage',storageError)}
  filters(games,data);
  const phone = window.matchMedia('(max-width:805px)');
  $('clues').open=!phone.matches;
  phone.addEventListener('change',()=>{$('clues').open=!phone.matches});
  const span=games[0].year+'–'+games.at(-1).year;
  label('retrieved','Retrosheet game logs · '+span+' · Retrieved '+data.retrieved);
  label('archive-size',format(games.length)+' games · '+format(postseason.length)+' in the postseason');
  $('modes').hidden=false;

  $('coverage').prepend(format(games.length)+' games · '+format(new Set(games.map(g=>g.park.split('-')[0])).size)+' parks. ');
  $('loading').hidden=true;
  $('workspace').hidden=false;

  function listGames() {
    const begin=page*size, end=Math.min(begin+size,matches.length);
    $('results').hidden=!matches.length;
    if (!matches.length) return;
    $('back').disabled=begin===0;
    $('more').disabled=end===matches.length;
    label('range',format(begin+1)+'–'+format(end)+' of '+format(matches.length));
    const list=document.createDocumentFragment();
    matches.slice(begin,end).forEach((g,offset)=>{
      const row=node('button');
      row.className='entry';
      if (begin+offset===current) row.setAttribute('aria-current','true');
      row.append(node('span',g.short+(g.phase==='REG'?'':' · '+g.phase+' '+g.seriesGame)),node('b',g.away+' '+g.a+'  ·  '+g.home+' '+g.h),
        node('span',g.venue),node('span',g.innings+' inn.'));
      row.setAttribute('aria-label',g.short+' · '+phaseTitle(g)+' · '+team(g.away,g.year)+' '+g.a+' at '+team(g.home,g.year)+' '+g.h+' · '+g.venue);
      row.onclick=()=>{show(begin+offset); $('game').focus()};
      list.append(row);
    });
    $('games').replaceChildren(list);
  }

  function updateSave(g) {
    label('diary','Saved games ('+format(saved.size)+')');
    $('diary').setAttribute('aria-pressed',onlySaved);
    $('save').setAttribute('aria-pressed',saved.has(g?.id));
    label('save',saved.has(g?.id)?'Remove saved game':'Save game');
  }

  function show(position) {
    current=position;
    page=Math.floor(position/size);
    const g=matches[current];
    label('notice','');
    $('rivalry').setAttribute('aria-pressed',$('club').value==='both');
    $('playoffs').setAttribute('aria-pressed',Boolean($('phase').value && $('phase').value!=='REG'));
    label('view','Show '+format(matches.length)+(matches.length===1?' match':' matches'));
    label('count',(g?format(current+1)+' of ':'')+format(matches.length)+(matches.length===1?' game':' games'));
    $('prev').disabled=position===0;
    $('next').disabled=position+1>=matches.length;
    $('ticket').hidden=$('controls').hidden=!g;
    $('empty').hidden=Boolean(g);
    updateSave(g);
    listGames();
    if (!g) {
      label('empty-text',onlySaved&&!saved.size?'Choose a game and press Save game to keep it here.':'Try removing a clue or clearing your filters. The Expos played from 1969 to 2004. Toronto’s first season was 1977.');
      return;
    }
    fillTicket(g,series);
  }

  function apply(preferId) {
    const values=Object.fromEntries(new FormData($('filters')));
    const extraCount=[...$('extras').querySelectorAll('select')].filter(el=>el.value).length;
    const count=Object.values(values).filter(Boolean).length;
    $('clues').querySelector('summary').textContent=count?'Edit search ('+count+' active '+(count===1?'clue':'clues')+')':'Search by date, park, player or score';
    $('extras').querySelector('summary').textContent='Score, opponent & more'+(extraCount?' ('+extraCount+')':'');
    matches=search(games,{...values,saved:onlySaved},saved);
    const candidate=preferId?matches.findIndex(g=>g.id===preferId):-1;
    show(Math.max(0,candidate));
  }

  function clear() {
    $('filters').reset();
    $('extras').open=false;
    onlySaved=false;
  }

  function openGame(id) {
    clear();
    apply(id);
  }

  function switchView(standings) {
    $('workspace').hidden=standings;
    $('results').hidden=standings || !matches.length;
    $('standings').hidden=!standings;
    $('games-mode').setAttribute('aria-pressed',!standings);
    $('standings-mode').setAttribute('aria-pressed',standings);
    if (!standings) race.close();
  }
  const race=raceView(games,data.retrieved,(club,year,id)=>{
    switchView(false);
    clear();
    $('club').value=club;
    $('year').value=year;
    $('phase').value='REG';
    apply(id);
    history.pushState(null,'',location.pathname);
    $('game').focus();
  });
  function readLocation(focus=false) {
    const params=new URLSearchParams(location.hash.slice(1));
    const isTable=params.has('standings');
    switchView(isTable);
    if (isTable) {
      race.open(params.get('standings'));
      if (focus) $('standings').scrollIntoView({block:'nearest'});
      return;
    }
    const raw=params.get('game');
    // Keep the visitor's filters when moving between games in a series.
    const pos=focus && raw ? matches.findIndex(g=>g.id===raw) : -1;
    if (pos>=0) show(pos);
    else if (raw || !focus) openGame(index.has(raw)?raw:settings.opening);
    if (raw && !index.has(raw)) label('notice','That game is outside this archive. Showing the opening example.');
    if (focus) $('game').focus();
  }
  $('games-mode').onclick=()=>{
    if (!$('workspace').hidden) return;
    history.pushState(null,'',location.pathname);
    switchView(false);
  };
  $('standings-mode').onclick=()=>{
    if (!$('standings').hidden) return;
    const g=matches[current];
    location.hash=g?$('from-game').hash:divisionLink('MON','1994','0811');
  };
  // Keep public game/standings links free of search terms and saved-game IDs.
  function clearLink() {
    if (/^#(game|rematch)=/.test(location.hash)) history.replaceState(null,'',location.pathname);
  }

  $('filters').oninput=()=>{clearLink();apply()};
  $('filters').onsubmit=e=>{e.preventDefault(); if(phone.matches) $('clues').open=false; $('game').focus()};
  $('rivalry').onclick=()=>{
    const toggle=$('club').value!=='both';
    clearLink(); clear(); if(toggle) $('club').value='both'; apply(settings.opening);
  };
  $('playoffs').onclick=()=>{
    const entering=$('playoffs').getAttribute('aria-pressed')!=='true';
    clearLink(); clear();
    if (entering) $('phase').value='post';
    apply(entering?'TOR199310230':settings.opening);
  };
  $('clear').onclick=()=>{clearLink(); openGame()};
  $('reset').onclick=()=>{$('clear').click(); $('game').focus()};
  $('diary').onclick=()=>{
    const enter=!onlySaved;
    clearLink(); clear(); onlySaved=enter; apply();
  };
  $('prev').onclick=()=>{clearLink(); show(current-1)};
  $('next').onclick=()=>{clearLink(); show(current+1)};
  $('back').onclick=()=>{page--; listGames()};
  $('more').onclick=()=>{page++; listGames()};
  $('games').addEventListener('click',clearLink);
  for (const example of sampleGames(settings.examples,index)) {
    const trigger=node('button',example.label);
    trigger.className='link';
    trigger.onclick=()=>{clearLink(); openGame(example.id); $('game').focus()};
    $('examples').append(trigger);
  }
  $('save').onclick=()=>{
    const g=matches[current];
    const removing=saved.has(g.id);
    if (removing) saved.delete(g.id);
    else saved.add(g.id);
    let stored=true;
    try {
      if (saved.size) localStorage.setItem(key,JSON.stringify([...saved]));
      else localStorage.removeItem(key);
    } catch {stored=false;label('storage',storageError)}
    if (onlySaved) apply();
    else updateSave(g);
    label('notice',!stored?storageError:removing?'Removed from saved games.':'Game saved on this device.');
  };
  $('copy').onclick=async()=>{
    const url=$('permalink').href;
    try {
      await navigator.clipboard.writeText(url);
      label('notice','Game link copied.');
    } catch {
      label('notice','Copy this game link manually. ');
      const field=node('input');
      field.readOnly=true;
      field.value=url;
      field.setAttribute('aria-label','Game link');
      $('notice').append(field);
      field.select();
    }
  };
  $('print').onclick=()=>window.print();
  window.addEventListener('hashchange',()=>{
    if (!location.hash || /^#(game|standings)=/.test(location.hash)) readLocation(true);
  });
  if (location.hash.startsWith("#standings=")) openGame(settings.opening);
  readLocation();
  mountSeriesGame(games,settings,data.retrieved);
  mountRematch(games,settings);
}

try {
  const response=await fetch(new URL('./games.json',import.meta.url));
  if (!response.ok) throw Error('Game archive unavailable');
  start(await response.json());
} catch (e) {
  $('workspace').hidden=true;
  $('loading').hidden=false;
  label('loading','The scorebook could not open. Reload this page or use the Retrosheet links below.');
  console.error(e);
}
