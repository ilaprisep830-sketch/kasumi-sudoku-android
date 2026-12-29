'use strict';
const assert=require('node:assert/strict');
const S=require('../app/src/main/assets/engine.js');
require('../app/src/main/assets/puzzles.js');

// Second solution counter uses independent row/column/block scans.
function ways(raw,engine) {
  const {size,height,width}=engine;
  const values=Array.from(raw,Number);
  function visit(){
    let best=null, cell=-1;
    for(let i=0;i<size*size;i++) {
      if(values[i])continue;
      const r=Math.floor(i/size),c=i%size,start=size*height*Math.floor(r/height)+width*Math.floor(c/width);
      let m=(1<<(size+1))-2;
      for(let j=0;j<size;j++){
        m&=~(1<<values[size*r+j]);
        m&=~(1<<values[size*j+c]);
        m&=~(1<<values[start+size*Math.floor(j/width)+j%width]);
      }
      if(!m)return 0;
      const candidates=[];
      for(let k=1;k<=size;k++)if(m&(1<<k))candidates.push(k);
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
function verify(raw,d,engine=S){
  const S=engine;
  assert.equal(raw.length,S.size*S.size);
  const {solution,count}=S.solve(raw,2);
  assert.equal(count,1);
  assert.equal(ways(raw,S),1);
  for(const group of S.units)assert.equal(group.map(i=>solution[i]).sort().join(''),'123456789'.slice(0,S.size));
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
assert.equal(new Set(PUZZLES.flat()).size,1600);
for(const [d,bank] of PUZZLES.entries()){
  assert.equal(bank.length,320);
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

assert.equal(new Set(MINI.flat()).size,150);
for(const group of MINI)for(const grid of group)verify(grid,null,S.mini);
const J=require('../app/src/main/assets/journey.js');
for(const mode of ['classic','mini','sprint','one','zen']){
  for(const d of S.range(mode==='mini'?3:5))for(const n of S.range(J.modeCount(mode))){
    const id=J.makeId(mode,d,n,3);
    assert.equal(J.readCode(J.code(id)),id);
    assert.equal(J.field(id),mode==='mini'?MINI[d][n]:PUZZLES[d][n]);
  }
}
for(const broken of ['K0000','M1051','S1001','X1301','M4002','K1001-5','S1001-9','<script>'])assert.equal(J.readCode(broken),null);
assert.equal(J.readCode('м 1001'),'mini-0-0');
const db=J.migrate({levels:{'0-1':{stars:3}},prefs:{theme:'dark'}});
assert.equal(db.xp,30);
assert.equal(db.prefs.theme,'dark');
const day='2026-12-30',game={id:'day-'+day,hints:0,mistakes:0};
J.reward(db,game,true,50000,3,day);
db.levels[game.id]={stars:3};
assert.ok(db.xp>=80);
J.reward(db,game,true,50000,3,day);
assert.equal(J.reward(db,game,true,50000,3,day).added,0);
assert.ok(J.goals(db,day).filter(g=>g.met).length>=2);
assert.ok(J.goals(db,'2026-12-31').every(g=>!g.met));
console.log('150 mini puzzles, challenge codes, migration, ranks and daily rewards OK');
