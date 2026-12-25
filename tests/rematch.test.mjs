import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readGames} from '../web/model.mjs';
import {settings} from '../web/settings.mjs';
import {rematches,atInning,resolvePair,otherCity} from '../web/rematches.mjs';
const games=readGames(JSON.parse(fs.readFileSync(new URL('../web/games.json',import.meta.url))));
const pairs=rematches(games);
test('Every paired game ends at its official score, including unplayed home halves',()=>{
  assert.equal(pairs.length,1237);
  assert.equal(pairs.filter(p=>p.a.home==='TOR').length,492);
  assert.equal(new Set(pairs.map(p=>p.id)).size,pairs.length);
  for(const {a,b} of pairs){
    assert.ok(a.innings>=9&&a.innings<b.innings);
    for(const k of ['a','h','away','home','park'])assert.equal(a[k],b[k]);
    for(const g of [a,b]){
      assert.equal(g.phase,'REG');
      assert.match(g.venue,/, (Montréal|Toronto)$/);
      assert.deepEqual(atInning(g,b.innings),{inning:g.innings,final:true,runs:[a.a,a.h]});
    }
  }
});
test('Two Dodgers visits, a Canada Day game and link recovery',()=>{
  const find=(id,n)=>resolvePair(pairs,settings.montrealPair,'#rematch='+id+'&inning='+n);
  const {pair:{a,b},inning}=find(settings.montrealPair,21);
  assert.deepEqual(atInning(a,5).runs,[0,0]);
  assert.deepEqual(atInning(a,6).runs,[1,0]);
  assert.deepEqual(atInning(b,inning).runs,[0,0]);
  assert.deepEqual([a.innings,b.innings,a.minutes,b.minutes,...a.hits,...b.hits],[9,22,157,374,4,3,20,13]);
  assert.equal(find(settings.torontoPair,9).pair.b.innings,19);
  assert.ok(find('bad',2).missing);
  assert.equal(find(settings.montrealPair,500).inning,9);
  for(const invalid of [{forfeit:'H'},{completion:'Aug 22'},{homeFirst:true},{minutes:null},{phase:'DS'},{innings:8}])
    assert.equal(rematches([{...a,...invalid},b]).length,0);
});
test('The two featured finishes are a minute apart and every time link uses a separate city',()=>{
  const montreal=pairs.find(x=>x.id===settings.montrealPair);
  const toronto=pairs.find(x=>x.id===settings.torontoPair);
  assert.deepEqual(otherCity(pairs,montreal.b),{pair:toronto,minutes:1,innings:3});
  assert.deepEqual(otherCity(pairs,toronto.b),{pair:montreal,minutes:1,innings:3});
  assert.equal(otherCity([montreal],montreal.b),null);
  const linked=new Set();
  for(const {b} of pairs){
    const result=otherCity(pairs,b);
    if(!result)continue;
    const next=result.pair.b;
    assert.ok(next.home!==b.home&&Math.abs(next.minutes-b.minutes)<=1&&Math.abs(next.innings-b.innings)>=2);
    linked.add(b.id);
  }
  assert.equal(linked.size,207);
});
