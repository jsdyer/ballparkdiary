import {teamName} from './standings.mjs';
import {rematches,atInning,resolvePair,otherCity} from './rematches.mjs';
const $=id=>document.getElementById('rematch-'+id);
const make=(tag,text)=>{
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  return e;
};
const duration=g=>Math.floor(g.minutes/60)+' h '+String(g.minutes%60).padStart(2,'0')+' min';
function card(target,g,n,total){
  const {runs,final,inning}=atInning(g,n);
  const heading=make('div');
  heading.className='rm-top';
  heading.append(make('strong',g.short),make('span',final?'Final · '+inning+' innings':'After '+inning));
  const score=make('div');
  score.className='rm-score';
  const lights=make('div');
  lights.className='rm-lights';
  lights.setAttribute('aria-hidden','true');
  for(let i=0;i<total;i++){
    const square=make('i');
    if(i>=g.innings)square.className='unused';
    else if(i<inning)square.className=g.lines.some(line=>line[i]>0)?'run':'played';
    lights.append(square);
  }
  score.append(make('b',runs.join('–')),lights);
  const hitCount=g.hits[0]+g.hits[1];
  const time=duration(g);
  const frames=g.lines[0].slice(0,inning).flatMap((v,i)=>v>0||g.lines[1][i]>0?[i+1]:[]);
  const note=final?time+' · '+hitCount+(hitCount===1?' hit':' hits'):
    frames.length?'Last run in inning '+frames.at(-1):'Still scoreless';
  const links=make('div'),game=make('a','Scorecard'),box=make('a','Retrosheet ↗');
  game.href='#game='+g.id;
  box.href=g.box;
  for(const link of [game,box])link.setAttribute('aria-label',link.textContent+' · '+g.short);
  links.append(game,box);
  target.replaceChildren(heading,score,make('p',note),links);
}
export function mountRematch(games,{montrealPair,torontoPair}){
  const list=rematches(games);
  if(!list.length)return;
  const panel=document.getElementById('rematch'),club=$('club'),menu=$('pair'),range=$('progress');
  const seed=id=>list.find(x=>x.id===id);
  let pair,inning;
  $('open').hidden=false;
  $('open').href='#rematch='+(seed(montrealPair)||list[0]).id+'&inning=9';
  $('count').textContent='Explore all '+list.length.toLocaleString('en-CA')+' pairs and check the rules';
  function draw(write){
    const {a,b,gap}=pair;
    const done=inning===b.innings;
    range.max=b.innings;range.value=inning;
    const text='Inning '+inning+' of '+b.innings;
    $('when').textContent=text;
    range.setAttribute('aria-valuetext',text);
    $('nine').setAttribute('aria-pressed',inning===9);
    $('final').setAttribute('aria-pressed',done);
    card($('a'),a,inning,b.innings);card($('b'),b,inning,b.innings);
    const lead=atInning(b,inning).runs;
    const behind=b.innings-inning;
    const longer=gap+' extra inning'+(gap===1?'':'s');
    $('answer').textContent=done?
      'Both ended '+a.a+'–'+a.h+'. The longer game took '+longer+'.':
      inning>=a.innings?'One game was over. The other was '+(lead[0]===lead[1]?'tied ':'at ')+lead.join('–')+' with '+behind+(behind===1?' inning':' innings')+' still to play.':
      'Both games were still going. Move the slider to follow the score inning by inning.';
    const extra=done&&otherCity(list,b);
    $('clock').hidden=!extra;
    if(extra){
      const other=extra.pair.b;
      const city=other.home==='MON'?'Montréal':'Toronto';
      $('gap').textContent=extra.innings+' innings apart. '+(extra.minutes?'Just one minute’s difference.':'Exactly the same game time.');
      $('time').textContent='Compare the '+b.innings+' innings on '+b.short+' with '+city+' on '+other.short+'. That game went '+other.innings+' innings in '+duration(other)+'.';
      $('across').textContent='See the '+city+' finish →';
      $('across').href='#rematch='+extra.pair.id+'&inning='+other.innings;
    }
    $('url').href='#rematch='+pair.id+'&inning='+inning;
    if(write){
      $('message').hidden=true;
      history.replaceState(null,'',$('url').hash);
    }
  }
  function select(item,n=9,write=true){
    pair=item;inning=n;
    const {a,b}=item;
    $('venue').textContent=a.venue;
    const away=teamName(a.away,a.year),later=teamName(b.away,b.year);
    $('teams').textContent=away+(away===later?'':' / '+later)+' at '+teamName(a.home,a.year);
    if(club.value!==a.home||!menu.length){
      club.value=a.home;
      menu.replaceChildren(...list.filter(x=>x.a.home===a.home).map(({a,b,id})=>
        new Option(teamName(a.away,a.year)+' · '+a.a+'–'+a.h+' · '+a.short+' / '+b.short,id)));
    }
    menu.value=pair.id;
    draw(write);
  }
  club.onchange=()=>{menu.replaceChildren();select(list.find(p=>p.a.home===club.value))};
  for(const opt of club.options)opt.disabled=!list.some(p=>p.a.home===opt.value);
  menu.onchange=()=>select(seed(menu.value));
  range.oninput=()=>{inning=Number(range.value);draw(true)};
  $('nine').onclick=()=>{inning=9;draw(true)};
  $('final').onclick=()=>{inning=pair.b.innings;draw(true)};
  $('next').onclick=()=>select(list[(list.indexOf(pair)+1)%list.length]);
  for(const [name,id] of [['expos',montrealPair],['jays',torontoPair]]){
    $(name).hidden=!seed(id);
    $(name).onclick=()=>select(seed(id));
  }
  function read(event){
    const open=location.hash.startsWith('#rematch=');
    $('open').hidden=open;panel.hidden=!open;
    if(!open)return;
    const match=resolvePair(list,montrealPair,location.hash);
    select(match.pair,match.inning,false);
    $('message').hidden=!match.missing;
    if(event)$('title').focus({preventScroll:true});
    panel.scrollIntoView();
  }
  window.addEventListener('hashchange',read);
  read();
}
