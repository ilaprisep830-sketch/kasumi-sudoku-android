/* Mode rules, reproducible challenge codes and progress shared by both boards. */
(function(root) {
  'use strict';
  const classic=typeof module!=='undefined'?require('./engine.js'):root.Sudoku;
  const modes={
    classic:{name:'Классика',icon:'levels',letter:'K',desc:'1 500 уровней · поле 9 × 9'},
    mini:{name:'Мини',icon:'mini',letter:'M',desc:'Поле 6 × 6 · 150 коротких партий'},
    sprint:{name:'Спринт',icon:'sprint',letter:'S',desc:'Успейте за 3, 5 или 10 минут'},
    one:{name:'Один шанс',icon:'heart',letter:'X',desc:'Одна жизнь · без подсказок'},
    zen:{name:'Дзен',icon:'lotus',letter:'Z',desc:'Без таймера · помощь без лимита'},
    day:{name:'Задача дня',icon:'calendar',desc:'Календарь за 12 месяцев'}
  };
  const kind=id=>/^\d-/.test(id)?'classic':id.split('-')[0];
  const makeId=(mode,d,n,minutes=5)=>[...(mode==='classic'?[]:[mode]),d,n,...(mode==='sprint'?[minutes]:[])].join('-');
  function spec(id) {
    const mode=kind(id);
    if(mode==='day')return {mode,d:classic.dailyLevel(id.slice(4)),n:null,minutes:0,engine:classic};
    const parts=id.split('-').slice(mode==='classic'?0:1).map(Number);
    return {mode,d:parts[0],n:parts[1],minutes:parts[2]||0,engine:mode==='mini'?classic.mini:classic};
  }
  function field(id) {
    const {mode,d,n}=spec(id);
    if(mode==='day')return classic.daily(PUZZLES,id.slice(4));
    return mode==='mini'?MINI[d][n]:PUZZLES[d][n];
  }
  function code(id){
    const {mode,d,n,minutes}=spec(id);
    if(mode==='day')return '';
    return modes[mode].letter+(d+1)+String(n+1).padStart(3,'0')+(minutes?'-'+minutes:'');
  }
  function readCode(value) {
    const str=value.trim().toUpperCase().replace(/\s/g,'').replace(/[КМСХЗ]/g,m=>({'К':'K','М':'M','С':'S','Х':'X','З':'Z'})[m]);
    const match=/^([KMSXZ])([1-5])(\d{3})(?:-(3|5|10))?$/.exec(str);
    if(!match)return null;
    const mode=Object.keys(modes).find(k=>modes[k].letter===match[1]);
    const d=+match[2]-1,n=+match[3]-1;
    if((mode==='sprint')!==!!match[4]||n<0||n>=(mode==='mini'?50:300)||(mode==='mini'&&d>2))return null;
    return makeId(mode,d,n,+match[4]);
  }
  const modeCount=k=>k==='mini'?50:300;
  const ranks=['Росток','Лист клена','Белая цапля','Журавль','Горный ветер','Хранитель сада','Мастер чисел','Сэнсэй','Легенда'];
  const gates=[0,50,150,350,750,1500,3000,6000,12000];
  const emptyStats=()=>({wins:0,losses:0,flawless:0,time:0,best:0,noHints:0});
  function migrate(db) {
    db.prefs={motion:true,haptics:true,advance:false,bold:false,...db.prefs};
    db.bookmarks??=[];
    db.recent??=[];
    db.activity??={};
    db.special??={};
    for(const m of ['mini','sprint','one','zen'])db.special[m]??=emptyStats();
    if(db.xp==null)db.xp=Object.values(db.levels).reduce((s,r)=>s+10*r.stars,0);
    return db;
  }
  function rank(xp){
    const i=gates.reduce((i,t,k)=>xp>=t?k:i,0);
    const next=gates[i+1]||0;
    return {title:ranks[i],index:i+1,next,name:ranks[i+1],percent:next?100*(xp-gates[i])/(next-gates[i]):100};
  }
  const tasks=[
    ['Победить в двух партиях','wins',2,20],
    ['Решить задачу на сегодня','today',1,20],
    ['Победить без ошибок','perfect',1,15],
    ['Победить без подсказок','solo',1,15],
    ['Решить мини-судоку','mini',1,15],
    ['Пройти обычный уровень','classic',1,15]
  ];
  function goals(db,date){
    const log=db.activity[date]||{}, day=Math.abs(classic.dayNumber(date));
    return [tasks[0],tasks[1],tasks[2+day%4]].map(([name,key,need,xp])=>{
      const done=Math.min(need,log[key]||0);return {name,done,need,xp,met:done===need};
    });
  }
  function reward(db,game,won,cost,stars,date){
    const mode=kind(game.id);
    db.recent.unshift({id:game.id,date,won,cost,stars:won?stars:0});
    db.recent.length=Math.min(30,db.recent.length);
    const daily=db.activity[date]??={};
    daily.plays=(daily.plays||0)+1;
    if(!won)return {added:0,completed:[]};
    const before=goals(db,date);
    const inc=k=>daily[k]=(daily[k]||0)+1;
    inc('wins');inc(mode);
    if(game.id==='day-'+date)inc('today');
    if(!game.mistakes)inc('perfect');
    if(!game.hints)inc('solo');
    const completed=goals(db,date).filter((v,i)=>v.met&&!before[i].met);
    const earned=Math.max(0,stars-(db.levels[game.id]?.stars||0))*10;
    const added=earned+completed.reduce((v,item)=>v+item.xp,0);
    db.xp+=added;
    return {added,completed};
  }
  const api={modes,kind,spec,makeId,modeCount,code,readCode,field,migrate,rank,goals,reward,emptyStats};
  if(typeof module!=='undefined')module.exports=api;else root.Journey=api;
})(globalThis);
