'use strict';
const assert=require('node:assert/strict');
const S=require('../app/src/main/assets/engine.js');
require('../app/src/main/assets/puzzles.js');

// Second solution counter uses independent row/column/block scans.
function ways(raw) {
  const values=Array.from(raw,Number);
  function visit(){
    let best=null, cell=-1;
    for(let i=0;i<81;i++) {
      if(values[i])continue;
      const r=Math.floor(i/9),c=i%9,start=27*Math.floor(r/3)+3*Math.floor(c/3);
      let m=1022;
      for(let j=0;j<9;j++){
        m&=~(1<<values[9*r+j]);
        m&=~(1<<values[9*j+c]);
        m&=~(1<<values[start+9*Math.floor(j/3)+j%3]);
      }
      if(!m)return 0;
      const candidates=[];
      for(let k=1;k<=9;k++)if(m&(1<<k))candidates.push(k);
      if(!best||best.length>candidates.length){best=candidates;cell=i;}
      if(best.length===1)break;
    }
    if(!best)return 1;
    let n=0;
    for(const d of best){values[cell]=d;n+=visit();if(n>1)break;}
    values[cell]=0;return n;
  }
  return visit();
}
function verify(raw,d){
  assert.match(raw,/^[0-9]{81}$/);
  const {solution,count}=S.solve(raw,2);
  assert.equal(count,1);
  assert.equal(ways(raw),1);
  for(const group of S.units)assert.equal(group.map(i=>solution[i]).sort().join(''),'123456789');
  for(const i of S.cells)if(raw[i]!=='0')assert.equal(+raw[i],solution[i]);
  if(d!=null)assert.equal(S.analyse(raw).rating,[0,0,1,2,3][d]);
  const grid=Array.from(raw,Number);
  for(let n=0;n<3;n++){
    const step=S.analyse(grid,true);
    if(!step)break;
    assert.equal(step.d,solution[step.i]);assert.equal(grid[step.i],0);
    grid[step.i]=step.d;
  }
}
assert.equal(PUZZLES.length,5);
assert.equal(new Set(PUZZLES.flat()).size,600);
for(const [d,bank] of PUZZLES.entries()){
  assert.equal(bank.length,120);
  for(const raw of bank)verify(raw,d);
  console.log('Difficulty '+(d+1)+': '+bank.length+' verified');
}
const daily=new Set();
for(let i=0;i<366;i++) {
  const key=new Date(Date.UTC(2028,0,i+1)).toISOString().slice(0,10);
  const raw=S.daily(PUZZLES,key);
  assert.equal(raw,S.daily(PUZZLES,key));
  assert.ok(!daily.has(raw));
  daily.add(raw);verify(raw);
}
assert.equal(S.solve('11'+'0'.repeat(79),2).count,0);
assert.equal(S.solve('0'.repeat(81),2).count,2);
assert.equal(S.peers.every(p=>new Set(p).size===20),true);
assert.deepEqual(S.streak(['2026-12-30','2026-12-31','2027-01-01'],'2027-01-02'),{current:3,best:3});
assert.deepEqual(S.streak(['2026-12-30','2026-12-31','2027-01-01'],'2027-01-03'),{current:0,best:3});
assert.deepEqual(S.streak([],'2026-12-31'),{current:0,best:0});
console.log('366 daily puzzles, hint logic, invalid grids and streaks OK');
