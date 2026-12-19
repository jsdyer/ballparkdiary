import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readGames,search,leadNote,parseLine,diaryFrom,sampleGames,phaseTitle} from '../web/model.mjs';
import {settings,teamNames} from '../web/settings.mjs';

const data=JSON.parse(readFileSync(new URL('../web/games.json',import.meta.url)));
const games=readGames(data), index=new Map(games.map(g=>[g.id,g]));
const first=index.get('TOR199707010');
const count=f=>search(games,f).length;
const sum=line=>line.reduce((a,n)=>a+(n==='x'?0:n),0);

test('all source games survive normalization once, with both clubs and all seasons',()=>{
  assert.equal(games.length,13630);
  assert.equal(index.size,games.length);
  assert.equal(count({club:'TOR'}),7961);
  assert.equal(count({club:'MON'}),5712);
  assert.equal(count({club:'both'}),43);
  assert.equal(new Set(games.map(g=>g.park.split('-')[0])).size,67);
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
  assert.equal(count({club:'both',length:'long'}),3);
  assert.equal(count({club:'TOR',park:'LAS01'}),2);
  assert.equal(count({club:'both',runs:'2',second:'1'}),3);
  assert.equal(count({club:'both',runs:'1',second:'2'}),3);
  assert.equal(count({club:'both',runs:'1',second:'1'}),0);
  assert.equal(count({second:'0'}),count({result:'shutout'}));
  assert.equal(count({runs:'0'}),count({second:'0'}));
  assert.equal(count({player:'Larry Walker'}),687);
  assert.equal(count({player:'larry walk'}),687);
  assert.equal(count({result:'tie'}),7);
  assert.equal(count({result:'home'})+count({result:'away'}),games.length-7);
});

test('multi-digit inning, missing attendance, doubleheader, tie, suspended game',()=>{
  assert.deepEqual(parseLine('1(10)00x'),[1,10,0,0,'x']);
  assert.throws(()=>parseLine('1(100x'));
  assert.equal(count({length:'double'}),788);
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

test('season boundaries, stage filters and series numbers',()=>{
  assert.equal(count({phase:'post'}),95);
  assert.equal(count({phase:'REG'}),13535);
  assert.equal(count({phase:'post',club:'MON'}),10);
  assert.equal(count({phase:'post',year:'2025'}),18);
  assert.deepEqual(['WC','DS','LCS','WS'].map(phase=>count({phase})),[7,17,52,19]);
  assert.equal(count({phase:'WS',year:'1993'}),6);
  const game=index.get('TOR199310230');
  assert.equal(phaseTitle(game),'World Series · Game 6');
  assert.deepEqual([game.a,game.h],[6,8]);
  assert.equal(games[0].id,'NYN196904080');
  assert.equal(games.at(-1).id,'TOR202609270');
  assert.equal(index.get('TOR202511010').venue,'Rogers Centre, Toronto');
  assert.equal(count({club:'MON',year:'2005'}),0);
  assert.equal(count({year:'1994',phase:'post'}),0);
  assert.equal(count({club:'TOR',year:'1976'}),0);
  assert.equal(games.filter(g=>Number(g.year)>=1990 && Number(g.year)<=1999 && g.phase==='REG').length,3097);
});

test('forfeits, relocated games and scheduled seven inning games',()=>{
  assert.match(leadNote(index.get('TOR197709150')),/awarded to TOR by forfeit/);
  assert.equal(index.get('PHI201006260').homeFirst,true);
  assert.equal(games.filter(g=>g.homeFirst).length,8);
  assert.ok(search(games,{year:'2021',length:'long'}).some(g=>g.id==='TOR202108072'));
  assert.equal(phaseTitle(index.get('MON198110190')),'National League Championship Series · Game 5');
});
