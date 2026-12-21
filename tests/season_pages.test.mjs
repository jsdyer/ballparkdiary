import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {features, render, totals, winStreak} from '../scripts/season_pages.mjs';
import {readGames} from '../web/model.mjs';
import {standings} from '../web/standings.mjs';

const read = path => JSON.parse(readFileSync(new URL('../web/'+path,import.meta.url)));
const archive=read('games.json'), ledger=read('standings.json');
function season(year) {
  const f=features.find(x=>x.year===year);
  const games=readGames({...archive,games:archive.games.filter(row=>row[0].slice(3,7)===year &&
    (row[0].startsWith(f.club) || row[1]===f.club))});
  return {games,regular:games.filter(g=>g.phase==='REG'),series:games.filter(g=>g.phase==='WS'),
    page:render(f,archive,ledger),board:(day,half)=>standings(ledger.seasons[year],year,f.club,day,half)};
}

test('the first and second halves reset in 1981, the full table stays available',()=>{
  const {page,board}=season('1981');
  assert.match(page,/#standings=MON-1981-0611-1/);
  assert.match(page,/#standings=MON-1981-1004-2/);
  assert.match(page,/#standings=MON-1981-1004"/);
  assert.equal(board('0919','2')[1].gb,2.5);
  assert.equal(board('0926','2')[1].gb,2.5);
  assert.equal(board('0926','2')[0].code,'MON');
  assert.equal(board('1004','2')[1].gb,0.5);
  assert.equal(board('1004')[1].code,'MON');
  assert.match(page,/Division Series · Philadelphia Phillies/);
});

test('the 1994 turnaround ends on August 11 with no invented postseason',()=>{
  const {page,regular,board}=season('1994');
  assert.equal(totals(regular.slice(-23),'MON').w,20);
  const august=regular.filter(g=>g.month==='08');
  assert.equal(august.length,11);
  assert.equal(totals(august.filter(g=>Math.abs(g.a-g.h)===1),'MON').w,5);
  assert.equal(board('0717')[1].gb,2);
  assert.deepEqual(board('0721').slice(0,2).map(t=>[t.w,t.l]),[[57,37],[57,37]]);
  assert.equal(board('0722')[1].gb,1.5);
  assert.equal(board('0726')[1].gb,3.5);
  assert.equal(board('0811')[1].gb,6);
  assert.match(page,/#game=PIT199408110/);
  assert.doesNotMatch(page,/October game by game/);
});

test('Toronto won four one-run games in 1992 despite the World Series run deficit',()=>{
  const {page,series,regular}=season('1992');
  assert.deepEqual(totals(series,'TOR'),{w:4,l:2,rf:17,ra:20});
  assert.equal(series.filter(g=>Math.abs(g.a-g.h)===1 && totals([g],'TOR').w).length,4);
  assert.equal(winStreak(regular,'TOR').length,8);
  assert.match(page,/TOR won 4–2 in games. Runs scored 17, allowed 20/);
  assert.match(page,/#game=ATL199210240/);
});

test('the 1993 regular-season streak stays separate from the World Series',()=>{
  const {page,regular,series,board}=season('1993');
  const run=winStreak(regular,'TOR');
  assert.equal(run.length,9);
  assert.equal(run[0].id,'TOR199309100');
  assert.equal(run.at(-1).id,'TOR199309210');
  assert.equal(board('0909')[1].rank,1);
  assert.equal(board('0921')[1].gb,5);
  assert.equal(series[3].lines[0][7],6);
  assert.equal(series[5].lines[1][8],3);
  assert.match(page,/#game=TOR199310230/);
});

test('every link names a real game in the right season, counts agree, and edits require review',()=>{
  for(const f of features){
    const {games,regular,page}=season(f.year);
    const ids=new Set(games.map(g=>g.id));
    for(const [,id] of page.matchAll(/#game=([A-Z0-9]+)/g))assert.ok(ids.has(id));
    assert.equal((page.match(/<i(?: class="defeat")?><\/i>/g)||[]).length,regular.length);
    assert.throws(()=>render({...f,expected:[]},archive,ledger),/Review/);
  }
  assert.throws(()=>render(features[0],archive,{...ledger,retrieved:''}),/Review/);
  assert.throws(()=>totals([{h:1,a:1}],'TOR'),/tie or forfeit/);
});
