(() => {
  'use strict';
  let S=Sudoku;
  const J=Journey, {modes,kind,spec,makeId}=J, {icon,crane,seal,waves}=Art;
  const $=sel=>document.querySelector(sel);
  const el=id=>document.getElementById(id);
  const screen=el('screen'), tabs=el('tabs'), overlay=el('overlay');
  const difficulties=['Лёгкий','Средний','Сложный','Эксперт','Мастер'];
  const technique=['Первые шаги','Меньше открытых цифр','Скрытые одиночки','Пары и исключения','Сложные цепочки'];
  const icons=['leaf','flower','sun','mountain','crown'];
  const titles={home:'Главная',levels:'Уровни',modes:'Режимы',awards:'Награды',stats:'Статистика'};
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
  J.migrate(db);
  let levelMode='classic',miniTab=0,modeChoice='classic',minutes=5,monthOffset=0;
  let locked=0,budget=0,favFilter='attempts',listPage=0,selectedAwards='all';
  let view='home', dialog='', prev='home', statsFilter=-1, page=0, game=null, solution=null, given=null;
  let playing=false, mark=0, notifyTimer=0, tip=null, finished=null, lastSaveAt=0, lastDate=S.dateKey();
  function save() {
    try{localStorage.setItem(key,JSON.stringify(db));persistent=true;}
    catch {if(persistent)toast('Не удалось сохранить прогресс. Проверьте свободное место.'); persistent=false;}
  }
  function toast(message) {
    const t=el('toast');
    clearTimeout(notifyTimer); t.textContent=message;t.classList.add('show');
    notifyTimer=setTimeout(()=>t.classList.remove('show'),1700);
  }
  function applyTheme() {
    const theme=db.prefs.theme, html=document.documentElement;
    html.dataset.theme=theme;
    html.classList.toggle('still',!db.prefs.motion);
    html.classList.toggle('bold',db.prefs.bold);
    $('meta[name=theme-color]').content={dark:'#10252d',light:'#f8f5ed',sakura:'#fcf3f0',winter:'#111e36'}[theme];
    window.Kasumi?.theme(theme,view==='home');
  }
  function vibrate(mistake=false){
    if(db.prefs.haptics)window.Kasumi?.tap(!!mistake);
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

  const beaten=(d,m='classic')=>S.range(J.modeCount(m)).filter(n=>db.levels[makeId(m,d,n)]).length;
  const gameTitle=id=>{
    const {mode,n}=spec(id);
    if(mode==='day')return 'Задача дня';
    return mode==='classic'?'Уровень '+(n+1):modes[mode].name+' · '+(n+1);
  };
  const levelName=id=>{
    const {d,minutes}=spec(id);
    return isDaily(id)?'Задача дня · '+shortDate(id.slice(4)):difficulties[d]+' · '+gameTitle(id)+(minutes?' · '+minutes+' мин':'');
  };
  const canHint=()=>kind(game.id)!=='one'&&(kind(game.id)==='zen'||game.hints<3);
  const isZen=()=>kind(game.id)==='zen';
  const activeTab=()=>levelMode==='mini'?miniTab:db.tab;
  const collectionId=n=>makeId(levelMode,activeTab(),n);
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
    const extra=key=>Object.values(db.special).reduce((a,r)=>a+r[key],0);
    const triple=Object.values(db.levels).filter(r=>r.stars===3).length;
    const mini=Object.keys(db.levels).filter(id=>kind(id)==='mini').length;
    const newWins=m=>db.special[m].wins;
    const missions=Object.keys(db.activity).filter(day=>J.goals(db,day).every(g=>g.met)).length;
    return [
      ['leaf','Первый шаг','Решить первое судоку',wins+extra('wins'),1],
      ['shield','Чистая партия','Победить без ошибок',perfect+extra('flawless'),1],
      ['eye','Своим умом','Решить без подсказок',total('noHints')+extra('noHints'),1],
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
      ['moon','Легенда Касуми','Пройти 500 уровней классики',solved,500],
      ['mini','Карманный формат','Победить в мини-судоку',mini,1],
      ['flower','Маленький сад','Пройти 50 разных мини-судоку',mini,50],
      ['gem','Мозаика','Пройти все мини-судоку',mini,150],
      ['sprint','Рывок','Успеть до конца отсчёта',newWins('sprint'),1],
      ['clock','Быстрые руки','Победить в спринте 10 раз',newWins('sprint'),10],
      ['heart','Верный ход','Пройти режим «Один шанс»',newWins('one'),1],
      ['shield','Стальное сердце','Выиграть с одной жизнью 10 раз',newWins('one'),10],
      ['lotus','Тишина','Завершить тренировку в «Дзен»',newWins('zen'),1],
      ['modes','Все пути','Победить в каждом из четырёх новых режимов',Object.values(db.special).filter(s=>s.wins).length,4],
      ['star','Созвездие','Собрать по три звезды в 30 задачах',triple,30],
      ['sun','Насыщенный день','Выполнить все задания за день',missions,1],
      ['calendar','Неделя свершений','Выполнить все задания дня 7 раз',missions,7],
      ['flame','Постоянство','Побеждать 30 дней подряд',streak,30],
      ['mountain','Тысяча ступеней','Пройти 1 000 уровней классики',solved,1000],
      ['crown','Великий мастер','Пройти всю классику',solved,1500]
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
    if(target==='modes')modeHub();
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
        <div class="weather" aria-hidden="true">${S.range(12).map(i=>`<i style="left:${i*9}%;animation-delay:-${i*2.1}s;animation-duration:${10+i%5*2}s"></i>`).join('')}</div>
        <div class="topControls">
          <button class="streak" data-act="nav" data-val="stats" aria-label="Серия побед в днях, ${streak}">${icon('flame',20,true)} ${streak} ${plural(streak,'день','дня','дней')}</button>
          <div class="homeShortcuts">${round('missions','gem','Задания дня',J.goals(db,date).every(g=>g.met)?'allDone':'')}${round('settings','cog','Настройки')}</div>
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
          <div class="dailyRow"><button class="dailyTitle" data-act="daily">${crane}<span><b>Задача дня</b><small>${cleared?'Решено · '+formatMs(cleared.best):active?'Продолжить · '+formatMs(active.ms):shortDate(date)+' · '+difficulties[S.dailyLevel(date)]}</small></span>
          </button>${round('calendar','calendar','Календарь задач')}</div>
          <div class="week">${week}</div>
        </div>
      </section>
    </div>`;
  }
  function top(title,aside) {
    return `<header class="pageHead"><h1>${title}</h1>${aside||round('settings','cog','Настройки')}</header>`;
  }
  const segment=(action,options,value)=>`<div class="pageSelect">${options.map(([id,label])=>`<button class="${id===value?'chosen':''}" data-act="${action}" data-val="${id}">${label}</button>`).join('')}</div>`;
  function modeHub(){
    const cards=['mini','sprint','one','zen','day','classic'];
    screen.innerHTML=`<div class="content">
      ${top('Режимы',round('code','key','Ввести код'))}
      <button class="modeHero" data-act="special" data-val="mini">
        <span>${icon('mini',27)} <b>Мини-судоку</b><small>150 задач на поле 6 × 6</small></span>${icon('arrow',23)}
      </button>
      <div class="box modesCard">${cards.slice(1).map((key,i)=>{
        const m=modes[key];
        return `<button class="mode" data-act="special" data-val="${key}">
          <span class="medal tone${[2,1,4,3,0][i]}">${icon(m.icon,23)}</span>
          <span><b>${m.name}</b><small>${m.desc}</small></span>${icon('next',17)}</button>`;
      }).join('')}</div>
      <button class="box codeBtn" data-act="code">${icon('key')} Ввести код ${icon('next',16)}</button>
      <p class="footnote">У друга есть Касуми? Отправьте ему код через меню «Ещё» на игровом поле. По коду откроется та же задача.</p>
    </div>`;
  }
  function choose(mode,collection=false) {
    modeChoice=mode;
    const max=J.modeCount(mode);
    const cards=difficulties.slice(0,mode==='mini'?3:5).map((name,d)=>{
      const n=S.range(max).filter(i=>db.levels[makeId(mode,d,i,minutes)]).length;
      return `<button data-act="difficulty" data-val="${d}" class="mode">
        <span class="medal tone${d}">${icon(icons[d],23)}</span>
        <span><b>${name}</b><small>${mode==='mini'?['22–23','17–18','13–14'][d]+' цифр на старте':technique[d]}</small></span><small>${n}/${max}</small>${icon('next',16)}</button>`;
    }).join('');
    modal(collection?'chooseLevels':'choose',collection?'Сложность':mode==='classic'?'Новая игра':modes[mode].name,`
      ${mode!=='classic'&&!collection?`<p class="caption">${mode==='mini'?'Цифры 1–6, блоки из двух строк и трёх столбцов.':modes[mode].desc}</p>`:''}
      ${mode==='sprint'?segment('duration',[[3,'3 мин'],[5,'5 мин'],[10,'10 мин']],minutes):''}
      <div class="modes">${cards}</div>
      ${!collection?'<button class="textBtn" data-act="nav" data-val="modes">Все режимы</button>':''}`);
  }
  function suggested(d) {
    const active=Object.values(db.attempts).filter(g=>kind(g.id)===levelMode&&g.d===d).sort((a,b)=>b.updated-a.updated);
    if(active.length)return spec(active[0].id).n;
    return S.range(J.modeCount(levelMode)).find(n=>!db.levels[makeId(levelMode,d,n)])||0;
  }
  function openLevels(m=levelMode) {
    levelMode=m;
    page=Math.floor(suggested(activeTab())/25);
    navigate('levels');
  }
  function newGame(d){
    const m=modeChoice;
    if(m==='mini')miniTab=d;
    if(m==='classic'){db.tab=d;save();}
    if(dialog==='chooseLevels'){openLevels(m);return;}
    const ids=S.range(J.modeCount(m)).map(n=>makeId(m,d,n,minutes));
    const fresh=ids.find(id=>!db.attempts[id]&&!db.levels[id]);
    if(fresh)start(fresh);
    else if(m==='classic'||m==='mini')openLevels(m);
    else selectLevel(ids.find(id=>db.attempts[id])||ids[Math.floor(Math.random()*ids.length)]);
  }
  function levels() {
    const d=activeTab(),max=J.modeCount(levelMode);
    const n=beaten(d,levelMode),suggestion=suggested(d);
    const list=S.range(25).map(i=>{
      const lvl=i+25*page,id=collectionId(lvl),record=db.levels[id],live=db.attempts[id];
      return `<button class="level ${record?'passed':''} ${live?'live':''} ${lvl===suggestion&&!record?'suggested':''}" data-act="level" data-val="${id}" aria-label="Уровень ${lvl+1}${live?', в игре':record?', решён':''}">
        ${lvl+1}${live?`<span class="mini">${icon('play',10,true)}</span>`:record?stars(record.stars,10):''}</button>`;
    }).join('');
    const first=Math.floor(page/4)*4;
    screen.innerHTML=`<div class="content">
      ${top(titles.levels,`<button class="counter" data-act="library">${icon('bookmark',18)} Мои игры</button>`)}
      ${segment('collection',[['classic','Классика · 9 × 9'],['mini','Мини · 6 × 6']],levelMode)}
      <button class="box difficultyBanner" data-act="chooseLevels">
        <span class="medal tone${d}">${icon(icons[d],24)}</span>
        <span><b>${difficulties[d]} ${icon('down',17)}</b><small>Пройдено ${n} из ${max}</small>${bar(100*n/max)}</span>
      </button>
      ${max>100?segment('book',[[0,'1–100'],[1,'101–200'],[2,'201–300']],first/4):''}
      ${segment('page',S.range(Math.min(4,max/25)).map(k=>[first+k,`${(first+k)*25+1}–${(first+k+1)*25}`]),page)}
      <div class="levelGrid">${list}</div>
      <p class="footnote">Все уровни открыты. Звёзды даются за победу, игру без ошибок и решение без готовых ответов.</p></div>`;
  }
  function library() {
    const records=favFilter==='recent'?db.recent:favFilter==='bookmarks'?db.bookmarks.map(id=>({id})):
      Object.values(db.attempts).sort((a,b)=>b.updated-a.updated);
    const pages=Math.ceil(records.length/10);
    listPage=Math.max(0,Math.min(pages-1,listPage));
    modal('library','Мои игры',segment('list',[['attempts','Начатые'],['bookmarks','Избранное'],['recent','История']],favFilter)+
      (records.length?records.slice(10*listPage,10*listPage+10).map(r=>{
        const id=r.id, info=r.date?(r.won?'Победа':'Поражение')+' · '+shortDate(r.date)+' · '+formatMs(r.cost):db.attempts[id]?'В игре · '+formatMs(db.attempts[id].ms):db.levels[id]?'Решено':'Не начато';
        return `<div class="saveItem"><button class="mode" data-act="level" data-val="${id}">
          <span class="medal">${icon(modes[kind(id)].icon)}</span>
          <span><b>${levelName(id)}</b><small>${info}</small></span>${icon('next',17)}</button>
          ${favFilter==='bookmarks'?`<button class="round" data-act="unmark" data-val="${id}" aria-label="Убрать из избранного">${icon('close',17)}</button>`:''}</div>`;
      }).join(''):`<p class="footnote">${{attempts:'Здесь появятся незавершённые партии.',bookmarks:'Нажмите на закладку над игровым полем, чтобы добавить задачу.',recent:'Здесь будут последние 30 завершённых партий.'}[favFilter]}</p>`)+
      (pages>1?pager('listPage',listPage,pages):''));
  }
  function pager(act,current,count) {
    return `<div class="pager"><button class="round" aria-label="Назад" data-act="${act}" data-val="${current-1}" ${current===0?'disabled':''}>${icon('back')}</button>
      <b>${current+1} из ${count}</b><button class="round" aria-label="Дальше" data-act="${act}" data-val="${current+1}" ${current+1===count?'disabled':''}>${icon('next')}</button></div>`;
  }
  function calendar(){
    const now=new Date(),first=new Date(now.getFullYear(),now.getMonth()-monthOffset,1,12);
    const num=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    const keys=S.range(num).map(i=>S.dateKey(new Date(first.getFullYear(),first.getMonth(),i+1,12)));
    const title=first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(/ г\.$/,'');
    const solved=keys.filter(k=>db.levels['day-'+k]).length;
    modal('calendar','Календарь',`<div class="pager">
      <button class="round" aria-label="Прошлый месяц" data-act="month" data-val="${monthOffset+1}" ${monthOffset>=11?'disabled':''}>${icon('back')}</button>
      <b>${title}</b><button class="round" aria-label="Следующий месяц" data-act="month" data-val="${monthOffset-1}" ${!monthOffset?'disabled':''}>${icon('next')}</button>
      </div><div class="monthGrid">
        ${days.map(d=>`<small>${d}</small>`).join('')}${'<span></span>'.repeat((first.getDay()+6)%7)}
        ${keys.map((k,i)=>`<button class="${db.levels['day-'+k]?'done':db.attempts['day-'+k]?'active':''} ${k===S.dateKey()?'today':''}" data-act="date" data-val="${k}" aria-label="${shortDate(k)}" ${k>S.dateKey()?'disabled':''}>${i+1}</button>`).join('')}
      </div><p class="caption">Решено за месяц · ${solved} из ${num}</p>${bar(100*solved/num)}
      <button class="textBtn" data-act="daily">Задача на сегодня</button>`);
  }
  function redBook(){
    const rank=J.rank(db.xp);
    return `<div class="awardLead">${waves()}<div><small>Ранг ${rank.index} · ${db.xp} XP</small>
      <strong>${rank.title}</strong>${bar(rank.percent)}
      <small>${rank.next?'До ранга «'+rank.name+'» ещё '+(rank.next-db.xp)+' XP':'Высший ранг'}</small></div>
      <div class="prize">${icon('star',22,true)} ${countStars()}</div></div>`;
  }
  function missions(){
    const goals=J.goals(db,S.dateKey());
    modal('missions','Задания дня',redBook()+`<div class="box awardList">
      ${goals.map(g=>`<div class="award ${g.met?'achieved':''}">
        <span class="medal">${icon(g.met?'check':'gem')}</span>
        <div><b>${g.name}</b><small>${g.done} / ${g.need}</small></div><b>+${g.xp} XP</b></div>`).join('')}
      </div>
      <p class="footnote">За каждую новую звезду вы получаете 10 XP. Опыт за задания начисляется автоматически. Новые задания появятся в полночь.</p>
      <button class="textBtn" data-act="nav" data-val="awards">Все награды</button>`);
  }
  function awards() {
    const count=Object.keys(db.awards).length,items=badges(),goals=J.goals(db,S.dateKey());
    const rows=items.map(([ic,title,desc,num,goal],i)=>{
      const won=db.awards[i];
      if((selectedAwards==='won'&&!won)||(selectedAwards==='todo'&&won))return '';
      return `<div class="award ${won?'achieved':''}"><span class="medal">${icon(ic,24)}</span>
        <div><b>${title}</b><small>${desc}</small>${won?`<small>${shortDate(won)}</small>`:goal>1?bar(num*100/goal):''}</div>
        ${won?icon('check'):`<small>${Math.min(num,goal)}/${goal}</small>`}</div>`;
    }).join('');
    screen.innerHTML=`<div class="content">
      ${top(titles.awards,`<div class="counter">${icon('awards',20)}${count} / ${items.length}</div>`)}
      ${redBook()}
      <button class="box codeBtn" data-act="missions">${icon('gem')} Задания дня · ${goals.filter(t=>t.met).length}/3 ${icon('next',17)}</button>
      ${segment('awardFilter',[['all','Все'],['won','Получены'],['todo','Осталось']],selectedAwards)}
      ${rows?`<div class="box awardList">${rows}</div>`:'<p class="footnote">'+(count?'Все награды получены!':'Здесь появятся ваши первые награды.')+'</p>'}</div>`;
  }
  const statGroups=['Все партии',...difficulties,'Мини','Спринт','Один шанс','Дзен'];
  function stats() {
    const f=statsFilter,group=[...db.stats,...['mini','sprint','one','zen'].map(m=>db.special[m])];
    const list=f===-1?group:[group[f]],sum=k=>list.reduce((n,v)=>n+v[k],0);
    const n=sum('wins'),lost=sum('losses'),best=Math.min(...list.filter(s=>s.best).map(s=>s.best));
    const streak=S.streak(db.dates,S.dateKey());
    const count=Object.keys(db.levels).filter(id=>['classic','mini'].includes(kind(id))).length;
    const blocks=[['flame',streak.current,'Серия, дней'],['sun',streak.best,'Лучшая серия'],['levels',count,'Из 1 650 уровней'],['calendar',Object.keys(db.levels).filter(isDaily).length,'Задач дня']];
    const week=S.range(7).map(i=>{
      const d=new Date();d.setDate(d.getDate()-6+i);
      return {day:days[(d.getDay()+6)%7],n:db.activity[S.dateKey(d)]?.wins||0};
    });
    const max=Math.max(1,...week.map(t=>t.n));
    screen.innerHTML=`<div class="content">
      ${top(titles.stats)}
      <div class="metrics">${blocks.map(([ic,num,label],i)=>`<div class="box"><span class="tone${i} medal">${icon(ic,22)}</span><div><b>${num}</b><small>${label}</small></div></div>`).join('')}</div>
      <div class="sectionTitle"><h2>Победы за неделю</h2><button data-act="history">История</button></div>
      <div class="box activity">${week.map(t=>`<div><b>${t.n}</b><i style="height:${3+t.n*49/max}px"></i><small>${t.day}</small></div>`).join('')}</div>
      <div class="sectionTitle"><h2>Партии</h2><button data-act="filter">${statGroups[f+1]} ${icon('down',16)}</button></div>
      <div class="box statList">
        ${line('Завершено',n+lost)}${line('Побед',n)}${line('Процент побед',n+lost?Math.round(n/(n+lost)*100)+'%':'—')}
        ${line('Без ошибок',sum('flawless'))}${line('Без готовых ответов',sum('noHints'))}
        ${line('Лучшее время',n?formatMs(best):'—')}${line('Среднее время',n?formatMs(sum('time')/n):'—')}
        ${line('Время в выигранных партиях',formatMs(sum('time')))}
      </div><p class="footnote">По сложности сгруппированы классика и задачи дня. У остальных режимов своя статистика. График показывает победы с версии 2.0.</p></div>`;
  }
  function codeDialog() {
    modal('code','Ввести код',`<p class="caption">Введите код друга, чтобы сыграть на том же поле.</p>
      <form id="challengeForm"><input type="text" maxlength="12" aria-label="Код задачи" id="challenge" autocomplete="off" placeholder="M1001" spellcheck="false">
      <p id="codeError" role="alert"></p>
      <button class="primary" type="submit">Открыть задачу ${icon('arrow',20)}</button></form>`);
    el('challengeForm').onsubmit=e=>{
      e.preventDefault();
      const id=J.readCode(el('challenge').value);
      if(!id){el('codeError').textContent='Проверьте код. Например, K1001 или S1001-5.';return;}
      selectLevel(id);
    };
  }
  function shareDialog(id){
    const code=J.code(id);
    modal('share','Код задачи',`<div class="outcome"><p>${levelName(id)}</p>
      <input class="copyCode" aria-label="Код задачи" readonly value="${code}">
      <p>Друг может ввести этот код в разделе «Режимы». У каждого своё время и свои ходы.</p></div>
      <button class="primary" data-act="send" data-val="${code}">${icon('send')} ${window.Kasumi?'Поделиться':'Скопировать код'}</button>`);
  }
  async function send(code){
    if(window.Kasumi){window.Kasumi.challenge(code);return;}
    try{await navigator.clipboard.writeText(code);toast('Код скопирован');}
    catch{const input=$('.copyCode');if(input){input.select();toast(document.execCommand('copy')?'Код скопирован':'Выделите и скопируйте код');}}
  }
  // A separate resumable session per puzzle. Hints and strikes cannot be undone.
  function start(id, reset=false) {
    if(view!=='play')prev=view;
    stopClock();
    const {mode,d,minutes,engine}=spec(id);
    S=engine;locked=0;budget=minutes*60000;
    const raw=J.field(id);
    given=Array.from(raw,Number);
    solution=S.solve(given).solution;
    if(reset||!db.attempts[id]){
      db.attempts[id]={id,d,grid:given.slice(),notes:Array(S.cells.length).fill(0),ms:0,mistakes:0,hints:0,
        limited:mode==='one'||(mode!=='zen'&&db.prefs.limit),selected:given.indexOf(0),pencil:false,history:[],redo:[]};
    }
    game=db.attempts[id];game.redo??=[];finished=null;db.last=id;game.updated=Date.now();save();navigate('play');
  }
  function board() {
    const daily=isDaily(game.id);
    screen.innerHTML=`<div class="gameWrap ${S.size===6?'smallGrid':''}">
      <header class="gameHead">${round('leave','back','Назад')}
        <div><h1>${gameTitle(game.id)}</h1><span>${daily?shortDate(game.id.slice(4))+' · ':''}${difficulties[game.d]}</span></div>
        ${round('settings','cog','Настройки')}
      </header>
      <div class="playArea">
        <div class="info"><span id="lives"></span><button id="mark" data-act="bookmark" aria-label="В избранное"></button>
          <div class="timePanel"><span id="time"></span><button aria-label="Пауза" data-act="pause">${icon('pause',19,true)}</button></div>
        </div>
        <div class="grid" id="grid" role="group" aria-label="Поле судоку">
          ${S.cells.map(i=>`<button data-act="cell" data-val="${i}" id="c${i}" class="cell"></button>`).join('')}
        </div>
        <div class="completion"><i id="progress"></i></div>
        <div class="tools">${[['undo','Отменить'],['erase','Стереть'],['notes','Заметки'],['hint','Помощь'],['more','Ещё']].map(([ic,t])=>`<button id="${ic}" data-act="${ic}"><span>${icon(ic,24)}${ic==='hint'||ic==='notes'?`<small id="${ic}Count"></small>`:''}</span>${t}</button>`).join('')}</div>
        <div class="numbers" id="numbers">${S.range(S.size).map(i=>`<button data-act="number" data-val="${i+1}" id="n${i+1}">${i+1}<small></small></button>`).join('')}</div>
      </div>
    </div>`;
    repaint();startClock();
  }
  function repaint() {
    const {grid,notes,selected:sel,mistakes,limited,pencil,hints}=game;
    const tally=Array(S.size+1).fill(0);
    const fav=db.bookmarks.includes(game.id);
    el('mark').setAttribute('aria-pressed',String(fav));
    el('mark').innerHTML=icon('bookmark',18,fav)+`<b>${grid.filter((n,i)=>n===solution[i]).length}/${grid.length}</b>`;
    const empty=given.filter(x=>!x).length;
    el('progress').style.width=100*grid.filter((n,i)=>!given[i]&&n===solution[i]).length/empty+'%';
    if(locked&&grid.filter((n,i)=>n===locked&&n===solution[i]).length===S.size)locked=0;
    for(const i of S.cells){
      const d=grid[i], cell=el('c'+i), fixed=given[i]>0, wrong=d&&solution[i]!==d;
      const same=db.prefs.highlight&&(locked||grid[sel])&&d===(locked||grid[sel]);
      const related=db.prefs.highlight&&S.peers[sel].includes(i);
      if(d&&!wrong)tally[d]++;
      cell.className=['cell',fixed?'fixed':wrong?'wrong':'entered',related?'peer':'',same?'same':'',i===sel?'selected':''].join(' ');
      const contents=d?String(d):notes[i]?`<span class="pencilGrid">${S.range(S.size).map(k=>`<span>${(notes[i]&(1<<(k+1)))?k+1:''}</span>`).join('')}</span>`:'';
      if(cell.innerHTML!==contents)cell.innerHTML=contents;
      cell.setAttribute('aria-label',`Строка ${S.row(i)+1}, столбец ${S.col(i)+1}, ${d||'пусто'}${fixed?', условие':wrong?', ошибка':''}${notes[i]?', заметки '+S.digits(notes[i]).join(', '):''}`);
      cell.setAttribute('aria-pressed',String(i===sel));
    }
    for(let d=1;d<=S.size;d++){
      const n=el('n'+d), remaining=S.size-tally[d];
      n.querySelector('small').textContent=remaining>0?remaining:'✓';
      n.className=locked===d?'locked':remaining===0?'complete':pencil&&(notes[sel]&(1<<d))?'marked':grid[sel]===d?'active':'';
      n.disabled=remaining===0 && !(pencil && (notes[sel]&(1<<d)));
      n.setAttribute('aria-label',`Цифра ${d}, осталось ${remaining}`);
    }
    const limit=kind(game.id)==='one'?1:3;
    el('lives').innerHTML=isZen()?icon('lotus',20)+' Дзен':limited?S.range(limit).map(i=>`<span class="${i>=limit-mistakes?'lost':''}">${icon('heart',21,true)}</span>`).join(''):'Ошибок · '+mistakes;
    el('lives').setAttribute('aria-label','Ошибок '+mistakes+(limited?' из '+limit:''));
    el('hintCount').textContent=kind(game.id)==='one'?'—':isZen()?'∞':3-hints;
    el('hint').disabled=!canHint();
    el('notes').classList.toggle('on',pencil);
    el('notes').setAttribute('aria-pressed',String(pencil));
    el('notesCount').textContent=pencil?'Вкл':'Выкл';

    el('undo').disabled=!game.history.length;
    el('erase').disabled=given[sel]>0||(!grid[sel]&&!notes[sel]);
    updateTime();
  }
  function updateTime() {
    if(view!=='play'||!el('time'))return;
    const rest=Math.ceil(Math.max(0,budget-game.ms)/1000)*1000;
    el('time').textContent=budget?formatMs(rest):!isZen()&&db.prefs.timer?formatMs(game.ms):'';
    el('time').classList.toggle('urgent',!!budget&&rest<=30000);
  }
  function tick() {
    if(!playing)return;
    const now=performance.now();game.ms+=Math.max(0,now-mark);mark=now;updateTime();
    if(budget&&game.ms>=budget){
      playing=false;game.ms=budget;finish(false,true);return;
    }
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
  function snapshot(i,affected=[]) {
    return [i,game.grid[i],game.notes[i],affected.map(j=>[j,game.notes[j]])];
  }
  function remember(i,affected=[]) {
    game.redo=[];
    game.history.push(snapshot(i,affected));
    if(game.history.length>100)game.history.shift();
  }
  function undo(redo=false) {
    const from=redo?game.redo:game.history,to=redo?game.history:game.redo;
    const last=from.pop();if(!last)return;
    const [i,d,n,others]=last;
    to.push(snapshot(i,others.map(a=>a[0])));
    game.selected=i;game.grid[i]=d;game.notes[i]=n;
    for(const [j,value] of others)game.notes[j]=value;
    locked=0;save();repaint();
  }
  function allNotes(clear=false){
    if(!clear&&game.grid.some((v,i)=>v&&v!==solution[i])){toast('Сначала исправьте красные клетки');return;}
    const next=game.grid.map((_,i)=>clear?0:S.maskAt(game.grid,i));
    const changes=S.cells.filter(i=>next[i]!==game.notes[i]);
    if(!changes.length){toast('Нет изменений');return;}
    remember(game.selected,changes.filter(i=>i!==game.selected));
    game.notes=next;save();repaint();toast(clear?'Заметки очищены':'Возможные цифры расставлены');
  }
  function more(){
    const items=[
      ['redo','redo','Вернуть ход',!game.redo.length],
      ['fill','mini','Заполнить заметки',kind(game.id)==='one'],
      ['clearNotes','erase','Очистить все заметки',!game.notes.some(Boolean)],
      ['bookmark','bookmark',db.bookmarks.includes(game.id)?'Убрать из избранного':'В избранное'],
      ['share','send','Код для друга',isDaily(game.id)],
      ['settings','cog','Настройки']
    ];
    modal('more','Ещё',`<div class="options">${items.map(([action,ic,label,off])=>`<button data-act="${action}" ${off?'disabled':''}>${icon(ic)}${label}${icon('next',17)}</button>`).join('')}</div>
      <p class="footnote">Зажмите цифру на клавиатуре и касайтесь пустых клеток, чтобы расставить её несколько раз. Повторное нажатие снимает фиксацию.</p>`);
  }
  function bookmark(id){
    if(db.bookmarks.includes(id))db.bookmarks=db.bookmarks.filter(x=>x!==id);
    else db.bookmarks.unshift(id);
    save();
  }
  function erase() {
    const i=game.selected;
    if(given[i]||(!game.notes[i]&&!game.grid[i]))return;
    remember(i);game.notes[i]=0;game.grid[i]=0;
    save();repaint();
  }
  function place(d,hint=false) {
    if(finished||d<1||d>S.size)return;
    tick();if(finished)return;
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
    const wrong=game.grid[i]&&game.grid[i]!==solution[i];
    const written=!game.pencil||hint;
    vibrate(wrong);
    if(written&&!wrong&&!locked&&!hint&&db.prefs.advance){
      const to=S.cells.map(n=>(i+1+n)%S.cells.length).find(j=>!game.grid[j]);
      if(to!=null)game.selected=to;
    }
    save();repaint();
    const c=el('c'+i);void c.offsetWidth;c.classList.add(wrong?'shake':'placed');
    if(wrong&&game.limited&&game.mistakes>=(kind(game.id)==='one'?1:3)){finish(false);return;}
    if(game.grid.every((n,j)=>n===solution[j])){finish(true);return;}
    if(written&&!wrong)for(const u of [S.row(i),S.size+S.col(i),2*S.size+S.box(i)]){
      if(S.units[u].every(j=>game.grid[j]===solution[j]))S.units[u].forEach(j=>el('c'+j).classList.add('solvedUnit'));
    }
  }
  function explain() {
    if(!canHint())return;
    locked=0;
    const err=game.grid.findIndex((v,i)=>v&&v!==solution[i]);
    if(err!==-1){
      game.selected=err;repaint();toast('Сначала исправьте цифру в красной клетке');return;
    }
    const step=S.analyse(game.grid,true);
    const i=step?step.i:game.grid[game.selected]?game.grid.indexOf(0):game.selected;
    const d=solution[i], u=step?.unit;
    game.selected=i;repaint();
    const label=`Строка ${S.row(i)+1}, столбец ${S.col(i)+1}`;
    const candidates=S.digits(S.maskAt(game.grid,i));
    const related=u!=null?S.units[u]:S.peers[i];
    let technique='Проверка вариантов',reason='Для каждого варианта нужно проверить, получится ли заполнить оставшееся поле без повторов.';
    if(step?.elimination){
      const e=step.elimination;
      technique=e.kind==='pair'?'Открытая пара':'Пересечение';
      reason=e.kind==='pair'?`В двух клетках возможны только цифры ${S.digits(e.m).join(' и ')}. Исключите их из остальных клеток той же группы.`:
        `В одной группе все варианты для цифры ${e.d} лежат на пересечении с другой. Вне пересечения во второй группе эту цифру можно исключить.`;
    }else if(step?.kind==='single'){
      technique='Единственный вариант';
      reason=`Посмотрите на подсвеченные клетки. В них уже есть ${S.size-1} разных цифр из ${S.size}. Какой не хватает?`;
    }else if(step?.kind==='hidden'){
      technique='Единственное место';
      reason=`В ${u<S.size?'строке':u<2*S.size?'столбце':'блоке'} № ${u%S.size+1} одна из возможных цифр подходит только сюда. Проверьте другие пустые клетки группы.`;
    }
    tip={i,d};
    modal('tip','Подсказка',`<div class="coach"><div class="map" style="--size:${S.size}">${S.cells.map(j=>`<span class="${i===j?'focus':related.includes(j)?'lit':''}">${i===j?'?':game.grid[j]||''}</span>`).join('')}</div>
      <div><b>${technique}</b><small>${label}</small></div></div>
      <div class="message"><p>${reason}</p>
      ${candidates.length>1?`<p>Кандидаты до исключений — ${candidates.join(', ')}.</p>`:''}</div>
      <button class="primary" data-act="reveal">${isZen()?'Вставить цифру':'Вставить цифру · −1 подсказка'}</button><button class="textBtn" data-act="close">Попробую сам</button>`);
  }
  function finish(win,expired=false) {
    if(finished)return;
    playing=false;
    const g=game,id=g.id,{mode,n}=spec(id),s=db.special[mode]||db.stats[g.d];
    const cost=Math.max(1000,Math.round(g.ms)), points=1+Number(!g.hints)+Number(!g.mistakes);
    const old=db.levels[id], firstBest=!!s.best&&cost<s.best;
    const oldRank=J.rank(db.xp);
    const prize=J.reward(db,g,win,cost,points,S.dateKey());
    const rank=J.rank(db.xp);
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
    const next=mode!=='day'&&n+1<J.modeCount(mode);
    const failure=expired?'Время вышло':mode==='one'?'Ошибка':'Три ошибки';
    modal('result',win?'Решено!':failure,`<div class="outcome">
      ${win?stars(points,46):icon(expired?'clock':'heart',46)}
      ${prize.added?`<div class="xp">+${prize.added} XP${rank.index>oldRank.index?' · Новый ранг «'+rank.title+'»':''}</div>`:''}
      ${prize.completed.map(t=>`<small>✓ ${t.name}</small>`).join('')}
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
    if(!db.prefs.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    for(let i=0;i<32;i++){
      const petal=document.createElement('i');petal.className='petal';
      petal.style.cssText=`left:${Math.random()*100}%;animation-delay:${Math.random()*0.8}s;animation-duration:${2+Math.random()*2}s;background:${['#f5bb87','#dfa247','#ff9186','#74c1b2'][i%4]}`;
      overlay.appendChild(petal);setTimeout(()=>petal.remove(),5000);
    }
  }

  function modal(name,title,content,cancellable=true) {
    el('toast').classList.remove('show');
    stopClock();dialog=name;
    overlay.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="modalName">
      <div class="sheetHead"><h2 id="modalName">${title}</h2>${cancellable?round('close','close','Закрыть'):''}</div>${content}</section>`;
    overlay.hidden=false;screen.inert=true;tabs.inert=true;
    screen.classList.toggle('veiled',name==='pause'||(view==='play'&&!!budget&&!finished&&name!=='tip'));
  }
  function close(resume=true) {
    dialog='';overlay.hidden=true;overlay.innerHTML='';
    screen.inert=false;tabs.inert=false;screen.classList.remove('veiled');
    if(resume)startClock();
  }
  function settings(keepScroll=false) {
    const y=keepScroll?$('.sheet').scrollTop:0;
    const themes=[['light','День','sun'],['dark','Ночь','moon'],['sakura','Сакура','flower'],['winter','Зима','snow']];
    const options=[
      ['limit','heart','Три жизни','Для новых партий'],
      ['sound','sound','Звук победы',''],['highlight','eye','Подсветка клеток',''],
      ['autoNotes','notes','Убирать заметки','После верного хода'],
      ['timer','clock','Показывать время','Кроме спринта и «Дзен»'],
      ['advance','arrow','Переход к пустой клетке','После верного хода'],
      ['bold','eye','Чёткие цифры','Жирный шрифт и контрастная сетка'],
      ['motion','flower','Анимации',''],
      ...(window.Kasumi?[['haptics','heart','Виброотклик','Если включён на телефоне']]:[])
    ];
    modal('settings','Настройки',`<div class="themeGrid">
      ${themes.map(([id,label,ic])=>`<button data-act="theme" data-val="${id}" aria-pressed="${db.prefs.theme===id}" class="theme-${id}">
        <i></i><span>${icon(ic,17)}${label}${db.prefs.theme===id?icon('check',17):''}</span></button>`).join('')}</div>
      <div class="options">${options.map(([k,ic,t,sub])=>`<button data-act="toggle" data-val="${k}" role="switch" aria-checked="${db.prefs[k]}">
        ${icon(ic,21)}<span>${t}${sub?`<small>${sub}</small>`:''}</span><i></i></button>`).join('')}
        <button data-act="rules">${icon('help',21)} Как играть ${icon('next',18)}</button>
      </div><p class="footnote">Судоку Касуми · 2.0</p>`);
    $('.sheet').scrollTop=y;
  }
  function rules() {
    modal('rules','Как играть',`<div class="message">
      <b>Цель игры</b><p>Заполните поле цифрами от 1 до 9. В каждой строке, каждом столбце и каждом квадрате 3 × 3 цифры не должны повторяться. В мини-судоку используются цифры 1–6 и блоки из двух строк и трёх столбцов.</p>
      <b>Новые режимы</b><p>В спринте заполните поле до конца отсчёта. В режиме «Один шанс» первая ошибка завершает игру. В «Дзен» скрыт таймер, нет лимита на ошибки и ответы.</p>
      <b>Выберите пустую клетку</b><p>Нажмите цифру под полем. Маленькое число под ней показывает, сколько таких цифр осталось поставить. Исходные цифры изменить нельзя.</p>
      <b>Заметки и подсказки</b><p>Включите карандаш, чтобы отметить возможные варианты. Повторное нажатие убирает заметку. Лампочка укажет на полезную клетку. Обычно на партию даются три ответа. В меню «Ещё» можно заполнить заметки и вернуть отменённый ход. Зажмите цифру для повторного ввода.</p>
      <b>Жизни и звёзды</b><p>Ошибка стоит одной жизни, даже если отменить ход. Ограничение можно отключить в настройках до начала партии. Победа приносит одну звезду. Ещё по одной дают за решение без ошибок и без готовых ответов.</p>
      <b>Сохранение</b><p>Каждый уровень сохраняется на этом устройстве. Новая задача дня появляется в полночь. В календаре доступны задачи за 12 месяцев. Для серии побеждайте каждый день.</p></div>
      <button class="primary" data-act="close">Понятно</button>`);
  }
  function pause() {
    if(view!=='play'||finished)return;
    modal('pause','Пауза',`<div class="outcome"><p>${levelName(game.id)}</p><strong>${budget?formatMs(Math.ceil((budget-game.ms)/1000)*1000):!isZen()&&db.prefs.timer?formatMs(game.ms):''}</strong></div>
      <button class="primary" data-act="close">${icon('play',18,true)} Продолжить</button>
      <button class="textBtn" data-act="confirmReset">Начать заново</button>
      <button class="textBtn" data-act="home">Сохранить и выйти</button>`);
  }
  function goBack() {
    if(dialog==='result'){navigate('home');return true;}
    if(dialog==='confirm'){pause();return true;}
    if(dialog==='rules'){settings();return true;}
    if(dialog==='tip')tip=null;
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
    if(view==='play'&&!dialog&&playing){tick();if(finished)return;}
    switch(action) {
      case 'nav':if(value==='levels')openLevels();else navigate(value);break;
      case 'home':navigate('home');break;
      case 'allLevels':
        if(kind(game.id)==='mini')miniTab=game.d;else db.tab=game.d;
        openLevels(kind(game.id)==='mini'?'mini':'classic');break;
      case 'leave':navigate(prev);break;
      case 'back':goBack();break;
      case 'settings':settings();break;
      case 'calendar':monthOffset=0;calendar();break;
      case 'month':monthOffset=Math.max(0,Math.min(11,v));calendar();break;
      case 'missions':missions();break;
      case 'awardFilter':selectedAwards=value;awards();break;
      case 'collection':openLevels(value);break;
      case 'book':page=v*4;levels();break;
      case 'library':case 'history':case 'list':
        favFilter=action==='history'?'recent':action==='library'?'attempts':value;
        listPage=0;library();break;
      case 'listPage':listPage=v;library();break;
      case 'unmark':bookmark(value);library();break;
      case 'bookmark':
        bookmark(game.id);repaint();
        if(dialog)close();
        toast(db.bookmarks.includes(game.id)?'В избранном':'Убрано из избранного');break;
      case 'special':if(value==='day')act('calendar');else choose(value);break;
      case 'duration':minutes=v;choose('sprint');break;
      case 'code':codeDialog();break;
      case 'share':shareDialog(game.id);break;
      case 'send':send(value);break;
      case 'more':more();break;
      case 'redo':close();undo(true);break;
      case 'clearNotes':case 'fill':close();allNotes(action==='clearNotes');break;
      case 'theme':db.prefs.theme=value;applyTheme();save();settings(true);break;
      case 'toggle':
        db.prefs[value]=!db.prefs[value];applyTheme();save();settings(true);
        if(view==='play')repaint();
        break;
      case 'rules':rules();break;
      case 'choose':choose('classic');break;
      case 'chooseLevels':choose(levelMode,true);break;
      case 'filter':
        modal('filter','Статистика',`<div class="modes">${statGroups.map((t,i)=>`<button class="mode" data-act="statChoose" data-val="${i-1}"><b>${t}</b>${statsFilter===i-1?icon('check'):''}</button>`).join('')}</div>`);break;
      case 'statChoose':statsFilter=v;close();stats();break;
      case 'difficulty':newGame(v);break;
      case 'page':page=v;levels();break;
      case 'level':selectLevel(value);break;
      case 'levelAgain':start(value);break;
      case 'date':if(value<=S.dateKey())selectLevel('day-'+value);break;
      case 'daily':selectLevel(dayId());break;
      case 'resume':start(resumeId());break;
      case 'cell':
        game.selected=v;
        if(locked&&!given[v]&&(!game.grid[v]||game.grid[v]!==solution[v]))place(locked);
        else repaint();
        break;
      case 'number':if(locked){locked=0;repaint();}else place(v);break;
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
      case 'next':{
        const {mode,d,n,minutes}=spec(game.id);selectLevel(makeId(mode,d,n+1,minutes));break;
      }
    }
  }
  let hold=0,ignoreNext=false;
  function cancelHold(){clearTimeout(hold);hold=0;}
  document.addEventListener('pointerdown',e=>{
    cancelHold();ignoreNext=false;
    const b=e.target.closest('button[data-act="number"]');
    if(!b||b.disabled||view!=='play'||dialog||!e.isPrimary)return;
    hold=setTimeout(()=>{
      if(!b.isConnected||dialog)return;
      const digit=+b.dataset.val;
      locked=locked===digit?0:digit;
      ignoreNext=true;vibrate();repaint();
      toast(locked?'Закреплено · '+digit+'. Выберите клетки':'Цифра откреплена');
    },480);
  });
  for(const event of ['pointerup','pointercancel','pointermove'])document.addEventListener(event,e=>{
    if(event!=='pointermove'||Math.abs(e.movementX)+Math.abs(e.movementY)>8)cancelHold();
  });
  document.addEventListener('contextmenu',e=>{if(e.target.closest('#numbers'))e.preventDefault();});
  document.addEventListener('click',e=>{
    if(ignoreNext&&e.target.closest('#numbers')){ignoreNext=false;return;}
    if(e.target===overlay){if(!['result','pause'].includes(dialog))goBack();return;}
    const b=e.target.closest('button[data-act]');
    if(!b||b.disabled||(dialog&&!overlay.contains(b)))return;
    act(b.dataset.act,b.dataset.val);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();goBack();return;}
    if(view!=='play'||dialog||finished||e.altKey||e.metaKey)return;
    const size=S.size;
    const k=e.key.toLowerCase(), s=game.selected;
    const moves={arrowleft:s%size?s-1:s,arrowright:s%size<size-1?s+1:s,arrowup:Math.max(s-size,s%size),arrowdown:Math.min(s+size,size*(size-1)+s%size)};
    if(k in moves)act('cell',moves[k]);
    else if(/^[1-9]$/.test(k)&&+k<=size)el('n'+k).click();
    else if(k==='backspace'||k==='delete'||k==='0')erase();
    else if(k==='n'||k==='т')act('notes');
    else if(k==='h'||k==='р')explain();
    else if(k==='z'&&e.ctrlKey)undo(e.shiftKey);
    else if(k==='y'&&e.ctrlKey)undo(true);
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
