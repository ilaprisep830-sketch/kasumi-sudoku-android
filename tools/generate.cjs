// Rebuild the offline bank in a deterministic order with: node tools/generate.cjs
const fs=require('node:fs'),path=require('node:path');
const S=require('../app/src/main/assets/engine.js');
const rng=S.random(0x3490bf31), int=n=>Math.floor(rng()*n);
const bank=[[],[],[],[],[]];
const size=120, seq=S.cells;
let attempts=0;
function add(t,g,score){
  if(bank[t].length<size)bank[t].push({grid:g.join(''),score});
}
while(bank.some(d=>d.length<size)) {
  const full=S.solve('0'.repeat(81),1,rng).solution;
  const g=full.slice(), target=bank[0].length<size ? 0 : bank[1].length<size ? 1:bank[2].length<size?2:3;
  const clues=[47-int(7),39-int(6),33-int(5),22+int(3)][target];
  const order=S.shuffle(seq.slice(),rng);
  let n=81, kept=false;
  for(const i of order) {
    const digit=g[i];g[i]=0;
    if(S.solve(g,2).count!==1){g[i]=digit;continue;}
    n--;
    if(n<=29 && target===3 && n<=29-int(3)){
      const a=S.analyse(g);
      if(a.rating===2 && bank[3].length<size){add(3,g,200*a.advanced-n);kept=true;break;}
      if(n<=26 && a.rating===3 && bank[4].length<size){
        const hard=S.solve(g,2).branches;
        if(hard>15){add(4,g,hard);kept=true;break;}
      }
    }
    if(n<=clues)break;
  }
  if(!kept && n===clues && target<3){
    const a=S.analyse(g);
    if(a.rating===(target===2?1:0))add(target,g,-n);
  }
  if(++attempts%500===0)console.log(attempts,bank.map(b=>b.length));
  if(attempts>50000)throw Error('Generation exhausted');
}
const out=bank.map(b=>[...b.slice(0,100).sort((a,b)=>a.score-b.score),...b.slice(100)].map(x=>x.grid));
fs.writeFileSync(path.join(__dirname,'../app/src/main/assets/puzzles.js'),'globalThis.PUZZLES = '+JSON.stringify(out,null,1)+';\n');
console.log('Complete',attempts,bank.map(b=>b.length));
