import { readGames, format, search, diaryFrom, sampleGames, leadNote } from './model.mjs';
import { settings, teamNames } from './settings.mjs';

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
const team = code => teamNames[code] || code;

function filters(games, data) {
  const add = (id,value,title=value) => $(id).add(new Option(title,value));
  for (const year of codes(games.map(g=>g.year))) add('year',year);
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

function fillTicket(g) {
  label('game-date',g.full);
  label('park-name',g.venue);
  label('permalink',g.id);
  $('permalink').href='#game='+g.id;
  $('permalink').setAttribute('aria-label','Game link for '+g.id);
  label('away',team(g.away));
  label('home',team(g.home));
  label('away-runs',g.a);
  label('home-runs',g.h);
  label('attendance',g.crowd?format(g.crowd):'Unavailable');
  label('duration',Math.floor(g.minutes/60)+' h '+g.minutes%60+' m');
  label('start',g.light==='N'?'Night':'Day');
  $('suspension').hidden=!g.completion;
  label('suspension',g.completion?'Completed on '+g.completion+'. The date above is the start.':'');
  $('music').href=g.chart;
  $('box').href=g.box;
  lineScore(g);
  $('rosters').replaceChildren(...g.batting.map((lineup,i)=>{
    const col=node('section'), list=node('ol');
    list.append(...lineup.map(name=>node('li',name)));
    col.append(node('h3',team(i?g.home:g.away)), node('p','Pitcher · '+g.pitchers[i]),list);
    return col;
  }));
}

function start(data) {
  const games=readGames(data), index=new Map(games.map(g=>[g.id,g]));
  const size=settings.pageSize;
  let saved=new Set(), matches=games, current=0, page=0, onlySaved=false;
  try {saved=diaryFrom(localStorage.getItem(key),index)}
  catch {label('storage',storageError)}
  filters(games,data);
  const phone = window.matchMedia('(max-width:805px)');
  $('clues').open=!phone.matches;
  phone.addEventListener('change',()=>{$('clues').open=!phone.matches});
  label('retrieved','Retrosheet game logs · 1990–99 · Retrieved '+data.retrieved);

  $('coverage').prepend(format(games.length)+' games · '+format(Object.keys(data.parks).length)+' parks. ');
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
      row.append(node('span',g.short),node('b',g.away+' '+g.a+'  ·  '+g.home+' '+g.h),
        node('span',g.venue),node('span',g.innings+' inn.'));
      row.setAttribute('aria-label',g.short+' · '+team(g.away)+' '+g.a+' at '+team(g.home)+' '+g.h+' · '+g.venue);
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
    label('view','Show '+format(matches.length)+(matches.length===1?' match':' matches'));
    label('count',(g?format(current+1)+' of ':'')+format(matches.length)+(matches.length===1?' game':' games'));
    $('prev').disabled=position===0;
    $('next').disabled=position+1>=matches.length;
    $('ticket').hidden=$('controls').hidden=!g;
    $('empty').hidden=Boolean(g);
    updateSave(g);
    listGames();
    if (!g) {
      label('empty-text',onlySaved&&!saved.size?'Choose a game and press Save game to keep it here.':'Try removing a clue or clearing your filters. Only regular-season games are included.');
      return;
    }
    fillTicket(g);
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

  function readLocation() {
    const raw=new URLSearchParams(location.hash.slice(1)).get('game');
    openGame(index.has(raw)?raw:settings.opening);
    if (raw && !index.has(raw)) label('notice','That game is outside this archive. Showing the opening example.');
  }

  // Preserve ordinary anchor navigation. A shared URL includes one reviewed game ID only.
  function clearLink() {
    if (location.hash.startsWith('#game=')) history.replaceState(null,'',location.pathname);
  }

  $('filters').oninput=()=>{clearLink();apply()};
  $('filters').onsubmit=e=>{e.preventDefault(); if(phone.matches) $('clues').open=false; $('game').focus()};
  $('rivalry').onclick=()=>{
    const toggle=$('club').value!=='both';
    clearLink(); clear(); if(toggle) $('club').value='both'; apply(settings.opening);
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
  window.addEventListener('hashchange',()=>{if (location.hash.startsWith('#game=')) readLocation()});
  readLocation();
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
