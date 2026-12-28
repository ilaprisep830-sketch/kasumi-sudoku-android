(() => {
  'use strict';
  const S=Sudoku, {icon,crane,seal,waves}=Art;
  const $=sel=>document.querySelector(sel);
  const el=id=>document.getElementById(id);
  const screen=el('screen'), tabs=el('tabs'), overlay=el('overlay');
  const difficulties=['Лёгкий','Средний','Сложный','Эксперт','Мастер'];
  const technique=['Первые шаги','Меньше открытых цифр','Скрытые одиночки','Пары и исключения','Сложные цепочки'];
  const icons=['leaf','flower','sun','mountain','crown'];
  const titles={home:'Главная',levels:'Уровни',awards:'Награды',stats:'Статистика'};
  const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const key='kasumi.profile.v1';
  const initial={
    levels:{}, attempts:{}, last:'', dates:[], awards:{},
    prefs:{theme:'light',sound:true,timer:true,highlight:true,limit:true,autoNotes:true},
    stats:difficulties.map(()=>({wins:0,losses:0,flawless:0,time:0,best:0,noHints:0})),
    tab:0
  };
  let db, persistent=true;
  try {db=JSON.parse(localStorage.getItem(key))||initial;} catch {db=initial;persistent=false;}
  let view='home', dialog='', prev='home', statsFilter=-1, page=0, game=null, solution=null, given=null;
  let playing=false, mark=0, notifyTimer=0, tip=null, finished=null, lastSaveAt=0, lastDate=S.dateKey();
  function save() {
    try{localStorage.setItem(key,JSON.stringify(db));persistent=true;}
    catch {if(persistent)toast('Не удалось сохранить прогресс. Проверьте свободное место.'); persistent=false;}
  }
  function toast(message) {
    const t=el('toast');
    clearTimeout(notifyTimer); t.textContent=message;t.classList.add('show');
    notifyTimer=setTimeout(()=>t.classList.remove('show'),2350);
  }
  function applyTheme() {
    document.documentElement.dataset.theme=db.prefs.theme;
    const dark=db.prefs.theme==='dark';
    $('meta[name=theme-color]').content=dark?'#09232d':view==='home'?'#ffebce':'#f8f5ed';
    if(window.Kasumi)window.Kasumi.theme(dark,view==='home');
  }
  function formatMs(t) {
    const seconds=Math.floor(t/1000);
    const f=n=>String(n).padStart(2,'0');
    return (seconds>=3600?f(Math.floor(seconds/3600))+':':'')+f(Math.floor(seconds/60)%60)+':'+f(seconds%60);
  }
  const shortDate=date=>new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
  const total=(field,filter=-1)=>db.stats.reduce((n,d,i)=>n+(filter<0||filter===i?d[field]:0),0);
  const isDaily=id=>id.startsWith('day-');
  const dayId=()=> 'day-'+S.dateKey();
  const levelId=(d,n)=>d+'-'+n;
  const beaten=d=>S.range(100).filter(n=>db.levels[levelId(d,n)]).length;
  const gameTitle=id=>isDaily(id)?'Задача дня':'Уровень '+(+id.split('-')[1]+1);
  const levelName=id=>isDaily(id)?'Задача дня · '+shortDate(id.slice(4)):difficulties[+id[0]]+' · '+gameTitle(id);
  const resumeId=()=>db.attempts[db.last]?db.last:Object.keys(db.attempts).sort((a,b)=>db.attempts[b].updated-db.attempts[a].updated)[0];
  const countStars=()=>Object.values(db.levels).reduce((a,r)=>a+r.stars,0);
  const plural=(n,one,few,many)=>n%10===1 && n%100!==11?one:n%10>=2 && n%10<=4 && !(n%100>=12&&n%100<=14)?few:many;
  const stars=(n,size=14)=>`<span class="stars" aria-label="${n} из 3 звёзд">${[1,2,3].map(i=>`<span class="${i<=n?'gold':''}">${icon('star',size,true)}</span>`).join('')}</span>`;
  const round=(act,ic,label,cl='')=>`<button class="round ${cl}" data-act="${act}" aria-label="${label}">${icon(ic)}</button>`;
  const line=(label,value)=>`<div class="line"><span>${label}</span><b>${value}</b></div>`;
  function badges() {
    const wins=total('wins'), solved=difficulties.reduce((sum,_,i)=>sum+beaten(i),0);
    const perfect=total('flawless'), streak=S.streak(db.dates,S.dateKey()).best;
    const daily=Object.keys(db.levels).filter(isDaily).length;
    return [
      ['leaf','Первый шаг','Решить первое судоку',wins,1],
      ['shield','Чистая партия','Победить без ошибок',perfect,1],
      ['eye','Своим умом','Решить без подсказок',total('noHints'),1],
      ['calendar','День за днём','Решить 3 задачи дня',daily,3],
      ['flame','В ритме','Побеждать 3 дня подряд',streak,3],
      ['levels','Коллекционер','Пройти 10 разных уровней',solved,10],
      ['sun','Семь рассветов','Побеждать 7 дней подряд',streak,7],
      ['clock','Быстрее ветра','Уложиться в 5 минут',db.stats.some(s=>s.best && s.best<=300000)?1:0,1],
      ['star','Звездочёт','Собрать 100 звёзд',countStars(),100],
      ['flower','Цветение','Решить 20 задач дня',daily,20],
      ['gem','Ювелир','Победить без ошибок 25 раз',perfect,25],
      ['mountain','На вершине','Пройти уровень «Эксперт»',beaten(3),1],
      ['crown','Мастер','Пройти уровень «Мастер»',beaten(4),1],
      ['awards','Полный круг','Пройти 100 уровней одной сложности',Math.max(...difficulties.map((_,i)=>beaten(i))),100],
      ['moon','Легенда Касуми','Пройти все 500 уровней',solved,500]
    ];
  }
  function updateAwards() {
    const won=[];
    badges().forEach(([ic,title,_,value,goal],i)=>{
      if(value>=goal&&!db.awards[i]){db.awards[i]=S.dateKey();won.push([ic,title]);}
    });
    return won;
  }
  const bar=pct=>`<div class="track"><div style="width:${Math.min(100,pct)}%"></div></div>`;
  function navigate(target) {
    stopClock();
    close(false);
    view=target;applyTheme();
    screen.className=view;
    tabs.hidden=view==='play';
    if(!tabs.hidden){
      tabs.innerHTML=Object.entries(titles).map(([v,t])=>`<button data-act="nav" data-val="${v}" ${v===view?'aria-current="page"':''}><span>${icon(v,23)}</span>${t}</button>`).join('');
    }
    if(target==='home')home();
    if(target==='levels')levels();
    if(target==='stats')stats();
    if(target==='awards')awards();
    if(target==='play')board();
    screen.scrollTop=0;
    el('toast').classList.remove('show');
  }
  function home() {
    const now=new Date(),date=S.dateKey(now), monday=new Date(now);
    monday.setDate(monday.getDate()-(now.getDay()+6)%7);
    const streak=S.streak(db.dates,date).current;
    const resume=resumeId(),daily=dayId(), cleared=db.levels[daily], active=db.attempts[daily];
    const week=days.map((day,i)=>{
      const dt=new Date(monday);dt.setDate(dt.getDate()+i);
      const k=S.dateKey(dt), done=db.levels['day-'+k];
      return `<button data-act="date" data-val="${k}" aria-label="Задача за ${shortDate(k)}" ${k>date?'disabled':''} class="${k===date?'today':''} ${done?'done':''}"><small>${day}</small><b>${done?icon('check',16):dt.getDate()}</b></button>`;
    }).join('');
    const primary=resume? 'Продолжить':'Новая игра';
    screen.innerHTML=`<div class="homeWrap">
      <header class="hero">
        <div class="landscape"></div>
        <div class="topControls">
          <button class="streak" data-act="nav" data-val="stats" aria-label="Серия побед в днях, ${streak}">${icon('flame',20,true)} ${streak} ${plural(streak,'день','дня','дней')}</button>
          ${round('settings','cog','Настройки')}
        </div>
        <div class="brand"><h1>Судоку${seal}</h1><div>Касуми</div></div>
      </header>
      <section class="actions">
        <div class="primary start">${waves()}<button class="launch" data-act="${resume?'resume':'choose'}">
          <span class="playBtn">${icon('play',21,true)}</span>
          <span class="ctaLabel">${primary}${resume?`<small>${levelName(resume)}</small>`:''}</span>
          ${resume?'':icon('arrow',25)}
          </button>
          ${resume?'<button class="newBtn" aria-label="Новая игра" data-act="choose"><span>+</span></button>':''}
        </div>
        <div class="daily box">
          <button class="dailyTitle" data-act="daily">${crane}<span><b>Задача дня</b><small>${cleared?'Решено · '+formatMs(cleared.best):active?'Продолжить · '+formatMs(active.ms):shortDate(date)+' · '+difficulties[S.dailyLevel(date)]}</small></span>
          <span class="circle">${icon(cleared?'check':'next',19)}</span></button>
          <div class="week">${week}</div>
        </div>
      </section>
    </div>`;
  }
  function top(title,aside) {
    return `<header class="pageHead"><h1>${title}</h1>${aside||round('settings','cog','Настройки')}</header>`;
  }
  function modeCards() {
    return difficulties.map((name,i)=>{
      const n=beaten(i);
      return `<button data-act="difficulty" data-val="${i}" class="mode">
        <span class="medal tone${i}">${icon(icons[i],23)}</span>
        <span><b>${name}</b><small>${technique[i]}</small></span><small>${n}/100</small>${icon('next',16)}</button>`;
    }).join('');
  }
  function suggested(d) {
    const active=Object.entries(db.attempts).filter(([id])=>id[0]===String(d)).sort((a,b)=>b[1].updated-a[1].updated);
    if(active.length)return +active[0][0].split('-')[1];
    return S.range(100).find(n=>!db.levels[levelId(d,n)])||0;
  }
  function levels() {
    const d=db.tab;
    const n=beaten(d),suggestion=suggested(d);
    const list=S.range(25).map(i=>{
      const lvl=i+25*page, id=levelId(d,lvl), record=db.levels[id], live=db.attempts[id];
      return `<button class="level ${record?'passed':''} ${live?'live':''} ${lvl===suggestion?'suggested':''}" data-act="level" data-val="${id}" aria-label="Уровень ${lvl+1}${live?', в игре':record?', решён':''}">
        ${lvl+1}${live?`<span class="mini">${icon('play',10,true)}</span>`:record?stars(record.stars,10):''}</button>`;
    }).join('');
    screen.innerHTML=`<div class="content">
      ${top(titles.levels,`<div class="counter">${icon('star',20,true)}${countStars()}</div>`)}
      <button class="box difficultyBanner" data-act="chooseLevels">
        <span class="medal tone${d}">${icon(icons[d],24)}</span>
        <span><b>${difficulties[d]} ${icon('down',17)}</b><small>Пройдено ${n} из 100</small>${bar(n)}</span>
      </button>
      <div class="pageSelect">${[0,1,2,3].map(i=>`<button class="${i===page?'chosen':''}" data-act="page" data-val="${i}">${i*25+1}–${i*25+25}</button>`).join('')}</div>
      <div class="levelGrid">${list}</div>
      <p class="footnote">Все уровни открыты. Звёзды даются за победу, игру без ошибок и решение без подсказок.</p></div>`;
  }
  function awards() {
    const count=Object.keys(db.awards).length, items=badges();
    screen.innerHTML=`<div class="content">
      ${top(titles.awards,`<div class="counter">${icon('awards',20)}${count} / ${items.length}</div>`)}
      <div class="awardLead">${waves()}<div><small>Собрано звёзд</small><strong>${icon('star',27,true)}${countStars()}</strong></div><div class="prize">${icon('awards',56)}</div></div>
      <div class="box awardList">${items.map(([ic,title,desc,num,goal],i)=>`<div class="award ${db.awards[i]?'achieved':''}">
        <span class="medal">${icon(ic,24)}</span><div><b>${title}</b><small>${desc}</small>${goal>1&&!db.awards[i]?bar(num*100/goal):''}</div>
        ${db.awards[i]?icon('check'):`<small>${Math.min(num,goal)}/${goal}</small>`}
      </div>`).join('')}</div></div>`;
  }
  function stats() {
    const f=statsFilter, sum=k=>total(k,f), n=sum('wins'),lost=sum('losses');
    const best=Math.min(...db.stats.filter((s,i)=>s.best&&(f===-1||i===f)).map(s=>s.best));
    const streak=S.streak(db.dates,S.dateKey());
    const blocks=[['flame',streak.current,'Серия, дней'],['sun',streak.best,'Лучшая серия'],['levels',difficulties.reduce((v,_,i)=>v+beaten(i),0),'Из 500 уровней'],['calendar',Object.keys(db.levels).filter(isDaily).length,'Задач дня']];
    screen.innerHTML=`<div class="content">
      ${top(titles.stats)}
      <div class="metrics">${blocks.map(([ic,num,label],i)=>`<div class="box"><span class="tone${i} medal">${icon(ic,22)}</span><div><b>${num}</b><small>${label}</small></div></div>`).join('')}</div>
      <div class="sectionTitle"><h2>Партии</h2><button data-act="filter">${difficulties[f]||'Все уровни'} ${icon('down',16)}</button></div>
      <div class="box statList">
        ${line('Завершено',n+lost)}${line('Побед',n)}${line('Процент побед',n+lost?Math.round(n/(n+lost)*100)+'%':'—')}
        ${line('Без ошибок',sum('flawless'))}${line('Без подсказок',sum('noHints'))}
        ${line('Лучшее время',n?formatMs(best):'—') }${line('Среднее время',n?formatMs(sum('time')/n):'—')}
      </div><p class="footnote">Время учитывается только в выигранных партиях. Серия растёт за победы в разные дни подряд.</p></div>`;
  }

  // A separate resumable session per puzzle. Hints and strikes cannot be undone.
  function start(id, reset=false) {
    if(view!=='play')prev=view;
    stopClock();
    const d=isDaily(id)?S.dailyLevel(id.slice(4)):+id[0];
    const raw=isDaily(id)?S.daily(PUZZLES,id.slice(4)):PUZZLES[d][+id.split('-')[1]];
    given=Array.from(raw,Number);
    solution=S.solve(given).solution;
    if(reset||!db.attempts[id]){
      db.attempts[id]={id,d,grid:given.slice(),notes:Array(81).fill(0),ms:0,mistakes:0,hints:0,
        limited:db.prefs.limit,selected:given.indexOf(0),pencil:false,history:[]};
    }
    game=db.attempts[id];finished=null;db.last=id;game.updated=Date.now();save();navigate('play');
  }
  function board() {
    const daily=isDaily(game.id);
    screen.innerHTML=`<div class="gameWrap">
      <header class="gameHead">${round('leave','back','Назад')}
        <div><h1>${gameTitle(game.id)}</h1><span>${daily?shortDate(game.id.slice(4))+' · ':''}${difficulties[game.d]}</span></div>
        ${round('settings','cog','Настройки')}
      </header>
      <div class="playArea">
        <div class="info"><span id="lives"></span>
          <div class="timePanel"><span id="time"></span><button aria-label="Пауза" data-act="pause">${icon('pause',19,true)}</button></div>
        </div>
        <div class="grid" id="grid" role="group" aria-label="Поле судоку">
          ${S.cells.map(i=>`<button data-act="cell" data-val="${i}" id="c${i}" class="cell"></button>`).join('')}
        </div>
        <div class="tools">${[['undo','Отменить'],['erase','Стереть'],['notes','Заметки'],['hint','Подсказка']].map(([ic,t])=>`<button id="${ic}" data-act="${ic}"><span>${icon(ic,24)}${ic==='hint'||ic==='notes'?`<small id="${ic}Count"></small>`:''}</span>${t}</button>`).join('')}</div>
        <div class="numbers" id="numbers">${S.range(9).map(i=>`<button data-act="number" data-val="${i+1}" id="n${i+1}">${i+1}<small></small></button>`).join('')}</div>
      </div>
    </div>`;
    repaint();startClock();
  }
  function repaint() {
    const {grid,notes,selected:sel,mistakes,limited,pencil,hints}=game;
    const tally=Array(10).fill(0);
    for(const i of S.cells){
      const d=grid[i], cell=el('c'+i), fixed=given[i]>0, wrong=d&&solution[i]!==d;
      const same=db.prefs.highlight&&grid[sel]&&d===grid[sel];
      const related=db.prefs.highlight&&S.peers[sel].includes(i);
      if(d&&!wrong)tally[d]++;
      cell.className=['cell',fixed?'fixed':wrong?'wrong':'entered',related?'peer':'',same?'same':'',i===sel?'selected':''].join(' ');
      const contents=d?String(d):notes[i]?`<span class="pencilGrid">${S.range(9).map(k=>`<span>${(notes[i]&(1<<(k+1)))?k+1:''}</span>`).join('')}</span>`:'';
      if(cell.innerHTML!==contents)cell.innerHTML=contents;
      cell.setAttribute('aria-label',`Строка ${S.row(i)+1}, столбец ${S.col(i)+1}, ${d||'пусто'}${fixed?', условие':wrong?', ошибка':''}${notes[i]?', заметки '+S.digits(notes[i]).join(', '):''}`);
      cell.setAttribute('aria-pressed',String(i===sel));
    }
    for(let d=1;d<10;d++){
      const n=el('n'+d), remaining=9-tally[d];
      n.querySelector('small').textContent=remaining>0?remaining:'✓';
      n.className=remaining===0?'complete':pencil&&(notes[sel]&(1<<d))?'marked':grid[sel]===d?'active':'';
      n.disabled=remaining===0 && !(pencil && (notes[sel]&(1<<d)));
      n.setAttribute('aria-label',`Цифра ${d}, осталось ${remaining}`);
    }
    el('lives').innerHTML=limited?[1,2,3].map(n=>`<span class="${n>3-mistakes?'lost':''}">${icon('heart',21,true)}</span>`).join(''):'Ошибок · '+mistakes;
    el('lives').setAttribute('aria-label','Ошибок '+mistakes+(limited?' из 3':''));
    el('notes').classList.toggle('on',pencil);
    el('notes').setAttribute('aria-pressed',String(pencil));
    el('notesCount').textContent=pencil?'Вкл':'Выкл';
    el('hintCount').textContent=3-hints;el('hint').disabled=hints>=3;
    el('undo').disabled=!game.history.length;
    el('erase').disabled=given[sel]>0||(!grid[sel]&&!notes[sel]);
    updateTime();
  }
  function updateTime() {
    if(view==='play'&&el('time'))el('time').textContent=db.prefs.timer?formatMs(game.ms):'';
  }
  function tick() {
    if(!playing)return;
    const now=performance.now();game.ms+=Math.max(0,now-mark);mark=now;updateTime();
    if(now-lastSaveAt>4500){save();lastSaveAt=now;}
  }
  function startClock() {
    if(view==='play'&&!dialog&&!finished&&!document.hidden&&!playing){
      mark=performance.now();playing=true;
    }
  }
  function stopClock() {
    if(!playing)return;
    tick();playing=false;save();
  }
  setInterval(()=>{
    tick(); const date=S.dateKey();
    if(date!==lastDate) {
      lastDate=date;
      if(view==='home'&&!dialog)home();
      if(view==='stats'&&!dialog)stats();
    }
  },400);
  function remember(i,affected=[]) {
    game.history.push([i,game.grid[i],game.notes[i],affected.map(j=>[j,game.notes[j]])]);
    if(game.history.length>100)game.history.shift();
  }
  function undo() {
    const last=game.history.pop();if(!last)return;
    const [i,d,n,others]=last;
    game.selected=i;game.grid[i]=d;game.notes[i]=n;
    for(const [j,value] of others)game.notes[j]=value;
    save();repaint();
  }
  function erase() {
    const i=game.selected;
    if(given[i]||(!game.notes[i]&&!game.grid[i]))return;
    remember(i);game.notes[i]=0;game.grid[i]=0;
    save();repaint();
  }
  function place(d,hint=false) {
    const i=game.selected, bit=1<<d;
    if(given[i]){toast('Выберите свободную клетку');return;}
    if(game.pencil&&!hint) {
      if(game.grid[i]){toast('Заметки можно ставить в пустых клетках');return;}
      remember(i);game.notes[i]^=bit;
    }else{
      if(game.grid[i]===d)return;
      const correct=d===solution[i];
      const affected=correct&&db.prefs.autoNotes?S.peers[i].filter(j=>game.notes[j]&bit):[];
      remember(i,affected);
      game.grid[i]=d;game.notes[i]=0;
      if(correct) {
        for(const j of affected)game.notes[j]&=~bit;
        if(hint)game.hints++;
      }else{
        game.mistakes++;
      }
    }
    tick();save();repaint();
    const wrong=game.grid[i]&&game.grid[i]!==solution[i];
    const c=el('c'+i);void c.offsetWidth;c.classList.add(wrong?'shake':'placed');
    if(wrong&&game.limited&&game.mistakes>=3){finish(false);return;}
    if(game.grid.every((n,j)=>n===solution[j]))finish(true);
  }
  function explain() {
    if(game.hints>=3)return;
    const err=game.grid.findIndex((v,i)=>v&&v!==solution[i]);
    if(err!==-1){
      game.selected=err;repaint();toast('Сначала исправьте цифру в красной клетке');return;
    }
    const step=S.analyse(game.grid,true);
    const i=step?step.i:game.grid[game.selected]?game.grid.indexOf(0):game.selected;
    const d=solution[i], u=step?.unit;
    game.selected=i;repaint();
    const label=`Строка ${S.row(i)+1}, столбец ${S.col(i)+1}`;
    let reason='Проверка всех допустимых вариантов оставляет в этой клетке только одну цифру.';
    if(step?.elimination) reason=step.elimination.kind==='pair'?'После исключения пар в этой клетке можно однозначно определить цифру.':'Если исключить кандидатов на пересечениях строк, столбцов и блоков, цифра определяется однозначно.';
    else if(step?.kind==='single')reason='В строке, столбце и блоке этой клетки уже встречаются восемь разных цифр. Осталась одна.';
    else if(step?.kind==='hidden')reason=`В ${u<9?'строке':u<18?'столбце':'блоке'} № ${u%9+1} для одной цифры осталась единственная подходящая клетка.`;
    tip={i,d};
    modal('tip','Подсказка',`<div class="message"><b>${label}</b><p>${reason}</p></div><button class="primary" data-act="reveal">Вставить цифру · −1 подсказка</button><button class="textBtn" data-act="close">Попробую сам</button>`);
  }
  function finish(win) {
    stopClock();
    const g=game, id=g.id, s=db.stats[g.d];
    const cost=Math.max(1000,Math.round(g.ms)), points=1+Number(!g.hints)+Number(!g.mistakes);
    const old=db.levels[id], firstBest=!!s.best&&cost<s.best;
    delete db.attempts[id];db.last=resumeId()||'';
    if(win){
      s.wins++;s.time+=cost;
      if(!g.mistakes)s.flawless++;
      if(!g.hints)s.noHints++;
      s.best=s.best?Math.min(s.best,cost):cost;
      if(!db.dates.includes(S.dateKey()))db.dates.push(S.dateKey());
      db.levels[id]={stars:Math.max(old?.stars||0,points),best:Math.min(old?.best||Infinity,cost)};
    }else s.losses++;
    const earned=win?updateAwards():[];finished={win};save();repaint();
    if(win && db.prefs.sound){
      const audio=el('chime');audio.currentTime=0;audio.play().catch(()=>{});
    }
    const bonus=earned.length?`<div class="newAwards">${earned.map(([ic,name])=>`<span>${icon(ic,18)}${name}</span>`).join('')}</div>`:'';
    const next=!isDaily(id)&&+id.split('-')[1]<99;
    modal('result',win?'Решено!':'Три ошибки',`<div class="outcome">
      ${win?stars(points,46):icon('heart',46)}
      <p>${levelName(id)}</p>
      ${win&&firstBest?'<b>Личный рекорд!</b>':''}
      <div class="resultData"><div><b>${formatMs(cost)}</b><small>Время</small></div><div><b>${g.mistakes}</b><small>Ошибки</small></div><div><b>${g.hints}</b><small>Подсказки</small></div></div>
      ${bonus?'<h3>Новые награды</h3>'+bonus:''}
      </div>
      <button class="primary" data-act="${!win?'restart':next?'next':'allLevels'}">${!win?'Ещё раз':next?'Следующий уровень':'Все уровни'} ${icon('arrow',21)}</button>
      <button class="textBtn" data-act="home">На главную</button>`,false);
    if(win)celebrate();
  }
  function celebrate() {
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    for(let i=0;i<32;i++){
      const petal=document.createElement('i');petal.className='petal';
      petal.style.cssText=`left:${Math.random()*100}%;animation-delay:${Math.random()*0.8}s;animation-duration:${2+Math.random()*2}s;background:${['#f5bb87','#dfa247','#ff9186','#74c1b2'][i%4]}`;
      overlay.appendChild(petal);setTimeout(()=>petal.remove(),5000);
    }
  }

  function modal(name,title,content,cancellable=true) {
    stopClock();dialog=name;
    overlay.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="modalName">
      <div class="sheetHead"><h2 id="modalName">${title}</h2>${cancellable?round('close','close','Закрыть'):''}</div>${content}</section>`;
    overlay.hidden=false;screen.inert=true;tabs.inert=true;
    screen.classList.toggle('veiled',name==='pause');
  }
  function close(resume=true) {
    dialog='';overlay.hidden=true;overlay.innerHTML='';
    screen.inert=false;tabs.inert=false;screen.classList.remove('veiled');
    if(resume)startClock();
  }
  function settings(keepScroll=false) {
    const y=keepScroll?$('.sheet').scrollTop:0;
    const dark=db.prefs.theme==='dark';
    const options=[
      ['limit','heart','Три жизни','Для новых партий'],
      ['sound','sound','Звук победы',''],['highlight','eye','Подсветка клеток',''],
      ['autoNotes','notes','Убирать заметки','После верного хода'],
      ['timer','clock','Показывать время','']
    ];
    modal('settings','Настройки',`<div class="themes">
      <button data-act="theme" data-val="light" class="${!dark?'chosen':''}">${icon('sun',19)} День</button>
      <button data-act="theme" data-val="dark" class="${dark?'chosen':''}">${icon('moon',19)} Ночь</button></div>
      <div class="options">${options.map(([k,ic,t,sub])=>`<button data-act="toggle" data-val="${k}" role="switch" aria-checked="${db.prefs[k]}">
        ${icon(ic,21)}<span>${t}${sub?`<small>${sub}</small>`:''}</span><i></i></button>`).join('')}
        <button data-act="rules">${icon('help',21)} Как играть ${icon('next',18)}</button>
      </div><p class="footnote">Судоку Касуми · 1.0</p>`);
    $('.sheet').scrollTop=y;
  }
  function rules() {
    modal('rules','Как играть',`<div class="message">
      <b>Цель игры</b><p>Заполните поле цифрами от 1 до 9. В каждой строке, каждом столбце и каждом квадрате 3 × 3 цифры не должны повторяться.</p>
      <b>Выберите пустую клетку</b><p>Нажмите цифру под полем. Маленькое число под ней показывает, сколько таких цифр осталось поставить. Исходные цифры изменить нельзя.</p>
      <b>Заметки и подсказки</b><p>Включите карандаш, чтобы отметить возможные варианты. Повторное нажатие убирает заметку. Лампочка укажет на полезную клетку. На партию даются три готовых ответа.</p>
      <b>Жизни и звёзды</b><p>Ошибка стоит одной жизни, даже если отменить ход. Ограничение можно отключить в настройках до начала партии. Победа приносит одну звезду. Ещё по одной дают за решение без ошибок и без готовых ответов.</p>
      <b>Сохранение</b><p>Каждый уровень сохраняется на этом устройстве. Новая задача дня появляется в полночь. Можно решить и задачи прошедших дней текущей недели. Для серии побеждайте каждый день.</p></div>
      <button class="primary" data-act="close">Понятно</button>`);
  }
  function pause() {
    if(view!=='play'||finished)return;
    modal('pause','Пауза',`<div class="outcome"><p>${levelName(game.id)}</p><strong>${db.prefs.timer?formatMs(game.ms):''}</strong></div>
      <button class="primary" data-act="close">${icon('play',18,true)} Продолжить</button>
      <button class="textBtn" data-act="confirmReset">Начать заново</button>
      <button class="textBtn" data-act="home">Сохранить и выйти</button>`);
  }
  function goBack() {
    if(dialog==='result'){navigate('home');return true;}
    if(dialog==='confirm'){pause();return true;}
    if(dialog==='rules'){settings();return true;}
    if(dialog){close();return true;}
    if(view==='play'){pause();return true;}
    if(view!=='home'){navigate('home');return true;}
    return false;
  }
  function selectLevel(id) {
    if(db.levels[id]&&!db.attempts[id]){
      modal('replay',gameTitle(id),`<div class="outcome">${stars(db.levels[id].stars,38)}<p>Лучшее время · ${formatMs(db.levels[id].best)}</p></div><button class="primary" data-act="levelAgain" data-val="${id}">Сыграть ещё раз</button>`);
    }else start(id);
  }
  function act(action,value) {
    const v=Number(value);
    switch(action) {
      case 'nav':
        if(value==='levels')page=Math.floor(suggested(db.tab)/25);
        navigate(value);break;
      case 'home':navigate('home');break;
      case 'allLevels':db.tab=game.d;page=Math.floor(suggested(db.tab)/25);navigate('levels');break;
      case 'leave':navigate(prev);break;
      case 'back':goBack();break;
      case 'settings':settings();break;
      case 'theme':db.prefs.theme=value;applyTheme();save();settings(true);break;
      case 'toggle':
        db.prefs[value]=!db.prefs[value];save();settings(true);
        if(view==='play')repaint();
        break;
      case 'rules':rules();break;
      case 'choose':case 'chooseLevels':
        modal(action,action==='choose'?'Новая игра':'Сложность',`<div class="modes">${modeCards()}</div>`);break;
      case 'filter':
        modal('filter','Сложность',`<div class="modes">${['Все уровни',...difficulties].map((t,i)=>`<button class="mode" data-act="statChoose" data-val="${i-1}"><b>${t}</b>${statsFilter===i-1?icon('check'):''}</button>`).join('')}</div>`);break;
      case 'statChoose':statsFilter=v;close();stats();break;
      case 'difficulty':
        db.tab=v;save();page=Math.floor(suggested(v)/25);
        if(dialog==='chooseLevels')navigate('levels');
        else {
          const fresh=S.range(100).find(n=>!db.attempts[levelId(v,n)]&&!db.levels[levelId(v,n)]);
          if(fresh!==undefined)start(levelId(v,fresh));
          else navigate('levels');
        }
        break;
      case 'page':page=v;levels();break;
      case 'level':selectLevel(value);break;
      case 'levelAgain':start(value);break;
      case 'date':if(value<=S.dateKey())selectLevel('day-'+value);break;
      case 'daily':selectLevel(dayId());break;
      case 'resume':start(resumeId());break;
      case 'cell':game.selected=v;repaint();break;
      case 'number':place(v);break;
      case 'erase':erase();break;
      case 'undo':undo();break;
      case 'notes':game.pencil=!game.pencil;repaint();save();break;
      case 'hint':explain();break;
      case 'reveal':
        if(tip&&dialog==='tip'){game.selected=tip.i;close();place(tip.d,true);tip=null;}
        break;
      case 'close':goBack();break;
      case 'pause':pause();break;
      case 'confirmReset':
        modal('confirm','Начать заново?',`<div class="message"><p>Текущие ходы и заметки будут удалены. Рекорды и звёзды сохранятся.</p></div>
        <button class="primary" data-act="restart">Начать заново</button><button class="textBtn" data-act="pause">Отмена</button>`);break;
      case 'restart':start(game.id,true);break;
      case 'next':selectLevel(levelId(game.d,+game.id.split('-')[1]+1));break;
    }
  }
  document.addEventListener('click',e=>{
    if(e.target===overlay){if(!['result','pause'].includes(dialog))goBack();return;}
    const b=e.target.closest('button[data-act]');
    if(!b||b.disabled||(dialog&&!overlay.contains(b)))return;
    act(b.dataset.act,b.dataset.val);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();goBack();return;}
    if(view!=='play'||dialog||finished||e.altKey||e.metaKey)return;
    const k=e.key.toLowerCase(), s=game.selected;
    const moves={arrowleft:s%9?s-1:s,arrowright:s%9<8?s+1:s,arrowup:Math.max(s-9,s%9),arrowdown:Math.min(s+9,72+s%9)};
    if(k in moves)act('cell',moves[k]);
    else if(/^[1-9]$/.test(k))el('n'+k).click();
    else if(k==='backspace'||k==='delete'||k==='0')erase();
    else if(k==='n'||k==='т')act('notes');
    else if(k==='h'||k==='р')explain();
    else if(k==='z'&&e.ctrlKey)undo();
    else if(k==='p'||k==='з')pause();
    else return;
    e.preventDefault();
  });
  function background() {
    if(playing)pause();
    stopClock();save();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)background();else startClock();});
  window.addEventListener('pagehide',background);
  window.KasumiBack=goBack;
  window.KasumiPause=background;
  navigate('home');
  if(!persistent)toast('Хранилище недоступно. Прогресс сохранится только до закрытия.');
})();
