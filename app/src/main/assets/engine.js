/* Pure Sudoku logic. Mask bit n represents digit n. No clocks, storage or UI here. */
(function (root) {
  'use strict';
  function make(size,height,width) {
  const all = (1<<(size+1))-2;
  const range = n => Array.from({length:n}, (_,i) => i);
  const indices = range(size), cells = range(size*size);
  const row = i => Math.floor(i / size);
  const col = i => i % size;
  const box = i => Math.floor(row(i)/height) * (size/width) + Math.floor(col(i)/width);
  const units = [row,col,box].flatMap(f => indices.map(k => cells.filter(i=> f(i)===k)));
  const peers = cells.map(i=>cells.filter(j=>i!==j && (row(i)===row(j)||col(i)===col(j)||box(i)===box(j))));
  const pop = range(1024).map(n=>n.toString(2).replace(/0/g,'').length);
  const low = n=> n & -n;
  const digit = n=>31-Math.clz32(n);
  const digits = mask=>indices.map(i=>i+1).filter(d=>mask & (1<<d));
  function maskAt(grid, i) {
    if (grid[i]) return 0;
    let m = all;
    for (const j of peers[i]) m &= ~(1<<grid[j]);
    return m;
  }
  function random(seed) {
    return function () {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
  }
  function shuffle(arr, rng) {
    for(let i=arr.length-1;i>0;i--) {
      const j = Math.floor(rng()*(i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
    return arr;
  }
  function solve(input, limit=1, rng=null) {
    const grid = Array.from(input,Number), used = new Uint16Array(3*size);
    const empty = [];
    if(grid.length!==cells.length)return {count:0,solution:null,branches:0};
    let count = 0, solution = null, branches = 0;
    for(const i of cells) {
      const d = grid[i];
      if (d===0) {empty.push(i); continue;}
      const r=row(i), c=col(i)+size, b=box(i)+2*size, bit=1<<d;
      if (!(Number.isInteger(d) && d>=1 && d<=size) || ((used[r]|used[c]|used[b])&bit))
        return {count,solution,branches};
      used[r]|=bit; used[c]|=bit; used[b]|=bit;
    }
    function visit(k) {
      if(k===empty.length){
        if(!count) solution=grid.slice();
        count++;
        return;
      }
      let best=10, idx=k, choices=0;
      for(let j=k;j<empty.length;j++){
        const i=empty[j], m=all&~(used[row(i)]|used[size+col(i)]|used[2*size+box(i)]);
        if(!m) return;
        if(pop[m]<best){best=pop[m]; idx=j; choices=m; if(best===1)break;}
      }
      if(best>1)branches++;
      const i=empty[idx], r=row(i), c=col(i)+size, b=box(i)+2*size;
      empty[idx]=empty[k];empty[k]=i;
      const order=rng && best>1?shuffle(digits(choices),rng):null;
      while(choices && count<limit){
        const bit=order?1<<order.pop():low(choices);
        choices^=bit; grid[i]=digit(bit);used[r]|=bit;used[c]|=bit;used[b]|=bit;
        visit(k+1);
        used[r]^=bit;used[c]^=bit;used[b]^=bit;
      }
      grid[i]=0;empty[k]=empty[idx];empty[idx]=i;
    }
    visit(0);
    return {count,solution,branches};
  }

  // Human techniques in ascending order. Preserve eliminations between steps.
  function analyse(input, stopAfterMove=false) {
    const grid = Array.from(input,Number);
    const masks=cells.map(i=>maskAt(grid,i));
    let rating=0, advanced=0, last=null;
    for(let left=grid.filter(v=>!v).length;left>0;) {
      let move=null;
      for(const i of cells) if(pop[masks[i]]===1){
        move={i,d:digit(masks[i]),kind:'single'};break;
      }
      if(!move) for(let u=0;u<3*size&&!move;u++){
        let seen=0,multiple=0;
        for(const i of units[u]){multiple|=seen&masks[i];seen|=masks[i];}
        const only=low(seen&~multiple);
        if(only) move={i:units[u].find(i=>masks[i]&only),d:digit(only),kind:'hidden',unit:u};
      }
      if(move){
        if(stopAfterMove)return {...move,elimination:last};
        if(move.kind==='hidden')rating=Math.max(rating,1);
        grid[move.i]=move.d;masks[move.i]=0;
        for(const j of peers[move.i])masks[j]&=~(1<<move.d);
        left--; continue;
      }
      let change=null;
      for(let u=0;u<3*size&&!change;u++){
        const group=units[u];
        for(const i of group){
          const m=masks[i];
          if(pop[m]!==2)continue;
          const pair=group.filter(j=>masks[j]===m);
          if(pair.length!==2)continue;
          const remove=group.filter(j=>masks[j]!==m && (masks[j]&m));
          if(remove.length){change={kind:'pair',unit:u,m,remove,pair};break;}
        }
        for(let d=1;d<=size&&!change;d++){
          const m=1<<d, hits=group.filter(j=>masks[j]&m);
          if(hits.length<2 || hits.length>3)continue;
          const targets=u<2*size ? [2*size+box(hits[0])] : [row(hits[0]),size+col(hits[0])];
          for(const t of targets){
            if(!hits.every(j=>units[t].includes(j)))continue;
            const remove=units[t].filter(j=>(masks[j]&m)&&!group.includes(j));
            if(remove.length){change={kind:'locked',unit:u,target:t,d,m,remove};break;}
          }
        }
      }
      if(!change) return stopAfterMove?null:{rating:3,advanced};
      for(const j of change.remove)masks[j]&=~change.m;
      advanced++;rating=2;last=change;
    }
    return stopAfterMove?null:{rating,advanced};
  }

  function dateKey(date=new Date()) {
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }
  const dayNumber=key=>Math.floor(Date.parse(key+'T00:00:00Z')/86400000);
  function streak(days, today) {
    const set=new Set(days.map(dayNumber));
    let p=dayNumber(today), best=0,current=0;
    if(!set.has(p))p--;
    while(set.has(p--))current++;
    for(const d of set){
      if(set.has(d-1))continue;
      let j=d;while(set.has(j))j++;
      best=Math.max(best,j-d);
    }
    return {best,current};
  }
  function dailyLevel(key) {
    return [0,1,1,2,2,3,2][((dayNumber(key)+3)%7+7)%7];
  }
  function daily(bank, key) {
    const day=dayNumber(key);
    const pool=bank[dailyLevel(key)].slice(-20);
    const rng=random(day^0x1af8093b), base=pool[(day%pool.length+pool.length)%pool.length];
    const axis=()=>shuffle([0,1,2],rng).flatMap(b=>shuffle([3*b,3*b+1,3*b+2],rng));
    const rr=axis(),cc=axis(),map=[0,...shuffle(indices.map(i=>i+1),rng)];
    const transpose=rng()<0.5;
    return cells.map(i=>map[base[rr[transpose?col(i):row(i)]*9+cc[transpose?row(i):col(i)]]]).join('');
  }
  return {size,height,width,range,cells,peers,row,col,box,units,pop,maskAt,digits,random,shuffle,solve,analyse,dateKey,dayNumber,streak,dailyLevel,daily};
  }
  const api=make(9,3,3);
  api.mini=make(6,2,3);
  if(typeof module!=='undefined')module.exports=api;
  else root.Sudoku=api;
})(globalThis);
