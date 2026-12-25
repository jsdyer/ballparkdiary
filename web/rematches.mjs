// Keep venue names as catalogued. A Montreal or Toronto home designation
// alone also includes games in San Juan, Buffalo and Dunedin.
export function rematches(games) {
  const groups=new Map(), pairs=[];
  for(const g of games){
    if(!['MON','TOR'].includes(g.home)||!/, (Montréal|Toronto)$/.test(g.venue)||
       g.phase!=='REG'||g.forfeit||g.completion||g.homeFirst||g.innings<9||
       g.a===g.h||!g.minutes||g.hits.some(n=>!Number.isInteger(n))) continue;
    const key=[g.park,g.away,g.home,g.a,g.h].join('.');
    if(!groups.has(key))groups.set(key,[]);
    const group=groups.get(key);
    for(const old of group){
      if(old.innings===g.innings)continue;
      const [a,b]=old.innings<g.innings?[old,g]:[g,old];
      pairs.push({a,b,id:a.id+'.'+b.id,gap:b.innings-a.innings});
    }
    group.push(g);
  }
  return pairs.sort((l,r)=>r.gap-l.gap||l.id.localeCompare(r.id));
}
export function atInning(g,n){
  const inning=Math.min(g.innings,n);
  const runs=g.lines.map(line=>line.slice(0,inning).reduce((sum,v)=>sum+(v==='x'?0:v),0));
  return {inning,runs,final:inning===g.innings};
}
export function resolvePair(list,seed,hash){
  const params=new URLSearchParams(hash.slice(1));
  const requested=params.get('rematch'), n=Number(params.get('inning'));
  const found=list.find(x=>x.id===requested);
  const pair=found||list.find(x=>x.id===seed)||list[0];
  if(!pair)return null;
  const valid=Number.isInteger(n)&&n>=1&&n<=pair.b.innings;
  return {pair,inning:found&&valid?n:9,missing:params.has('rematch')&&(!found||(params.has('inning')&&!valid))};
}

// Use the second (longer) game on both boards. Among opposite-city
// candidates at most a minute apart, prefer identical times, then the
// largest difference in innings. Retain the original pair order for ties.
export function otherCity(list,game){
  let best=null;
  for(const pair of list){
    if(pair.b.home===game.home)continue;
    const minutes=Math.abs(pair.b.minutes-game.minutes);
    const innings=Math.abs(pair.b.innings-game.innings);
    if(minutes>1||innings<2)continue;
    if(!best||minutes<best.minutes||(minutes===best.minutes&&innings>best.innings))
      best={pair,minutes,innings};
  }
  return best;
}
