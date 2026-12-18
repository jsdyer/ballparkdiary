import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readGames,search,leadNote,parseLine,diaryFrom,sampleGames} from '../web/model.mjs';
import {settings,teamNames} from '../web/settings.mjs';

const data=JSON.parse(readFileSync(new URL('../web/games.json',import.meta.url)));
const games=readGames(data), index=new Map(games.map(g=>[g.id,g]));
const first=index.get('TOR199707010');
const count=f=>search(games,f).length;
const sum=line=>line.reduce((a,n)=>a+(n==='x'?0:n),0);

test('all source games survive normalization once, with both clubs and 38 parks',()=>{
  assert.equal(games.length,3097);
  assert.equal(index.size,games.length);
  assert.equal(count({club:'TOR'}),1556);
  assert.equal(count({club:'MON'}),1554);
  assert.equal(count({club:'both'}),13);
  assert.equal(new Set(games.map(g=>g.park)).size,38);
  for (const g of games) {
    assert.equal(sum(g.lines[0]),g.a);
    assert.equal(sum(g.lines[1]),g.h);
    assert.equal(g.lines[0].length,g.lines[1].length);
    assert.equal(g.batting[0].length,9);
    assert.equal(g.batting[1].length,9);
    assert.equal(g.pitchers.length,2);
    assert.ok(teamNames[g.home] && teamNames[g.away]);
    assert.doesNotMatch(leadNote(g),/inning 0/);
  }
});

test('July 1, 1997 scorebook agrees with the original and the following game took 13 innings',()=>{
  assert.equal(first.venue,'SkyDome, Toronto');
  assert.equal(first.crowd,50436);
  assert.equal(first.minutes,146);
  assert.equal(first.light,'D');
  assert.deepEqual(first.hits,[10,2]);
  assert.deepEqual(first.errors,[0,0]);
  assert.deepEqual(first.pitchers,['Jeff Juden','Roger Clemens']);
  assert.equal(first.box,'https://www.retrosheet.org/boxesetc/1997/B07010TOR1997.htm');
  assert.equal(first.chart,'https://coolcode.ca/charttimemachine/#date=1997-07-01');
  const next=index.get('TOR199707020');
  assert.equal(next.innings,13);
  assert.deepEqual(next.errors,[1,0]);
  assert.equal(next.crowd,34176);
  assert.match(leadNote(next),/inning 13.*2 runs/);
});

test('partial memory filters and scores match in either order',()=>{
  const options={year:'1997',month:'07',day:'01',light:'D',park:'TOR02',other:'MON',result:'MON',player:'Clémens'};
  assert.deepEqual(search(games,options),[first]);
  assert.equal(count({...options,weekday:'weekend'}),0);
  assert.equal(count({club:'both',length:'long'}),1);
  assert.equal(count({club:'TOR',park:'LAS01'}),2);
  assert.equal(count({club:'both',runs:'2',second:'1'}),2);
  assert.equal(count({club:'both',runs:'1',second:'2'}),2);
  assert.equal(count({club:'both',runs:'1',second:'1'}),0);
  assert.equal(count({second:'0'}),count({result:'shutout'}));
  assert.equal(count({runs:'0'}),count({second:'0'}));
  assert.equal(count({player:'Larry Walker'}),651);
  assert.equal(count({player:'larry walk'}),651);
  assert.equal(count({result:'tie'}),2);
  assert.equal(count({result:'home'})+count({result:'away'}),games.length-2);
});

test('multi-digit inning, missing attendance, doubleheader, tie, suspended game',()=>{
  assert.deepEqual(parseLine('1(10)00x'),[1,10,0,0,'x']);
  assert.throws(()=>parseLine('1(100x'));
  assert.equal(count({length:'double'}),58);
  const leg=index.get('PHI199006111');
  assert.equal(leg.crowd,0);
  assert.ok(leg.box.endsWith('B06111PHI1990.htm'));
  assert.notEqual(leg.box,index.get('PHI199006112').box);
  assert.equal(leadNote(index.get('CHN199305280')),'Tied after 5 innings.');
  assert.match(index.get('BOS199605030').completion,/May 4, 1996/);
});

test('new example can be added without changing filters, stale storage is ignored',()=>{
  const additional={id:'TOR199707020',label:'Game two'};
  const examples=sampleGames([...settings.examples,additional,{label:'Bad',id:'NOT-A-KEY'}],index);
  assert.equal(examples.length,settings.examples.length+1);
  assert.equal(examples.at(-1),additional);
  for (const value of ['[]','42','{}','<bad data>']) assert.equal(diaryFrom(value,index).size,0);
  const saved=diaryFrom(JSON.stringify([first.id,first.id,'other']),index);
  assert.deepEqual(search(games,{saved:true},saved),[first]);
  assert.deepEqual(search(games,{saved:true,club:'TOR',year:'1990'},saved),[]);
});
