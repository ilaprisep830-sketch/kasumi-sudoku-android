"""End-to-end checks for version 2, including expiry, code entry and save migration."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'app/src/main/assets/index.html').as_uri()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=['--no-sandbox'])
    p = b.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                   timezone_id='Europe/Moscow', has_touch=True, reduced_motion='reduce')
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('requestfailed', lambda r: errors.append(r.url))
    p.goto(url)
    p.evaluate('document.fonts.ready')

    def click(act, val=None):
        selector = '[data-act="'+act+'"]'
        if val is not None:
            selector += '[data-val="'+str(val)+'"]'
        if p.locator("#overlay").is_visible():
            selector="#overlay "+selector
        p.locator(selector).first.tap()

    def db():
        return p.evaluate('JSON.parse(localStorage.getItem("kasumi.profile.v1"))')

    def fit():
        for w,h in [(320,568),(360,640),(360,800),(390,844),(412,891),(480,950)]:
            p.set_viewport_size({'width':w,'height':h})
            assert p.evaluate('''() => {
                const main = document.querySelector('main');
                return main.scrollWidth === main.clientWidth && main.scrollHeight === main.clientHeight;
            }'''), (w,h)
        p.set_viewport_size({'width':390,'height':844})

    def solve():
        p.evaluate('''() => {
            const d=JSON.parse(localStorage.getItem('kasumi.profile.v1'));
            const game=d.attempts[d.last];
            const s=Journey.spec(game.id).engine, answer=s.solve(game.grid).solution;
            game.grid.forEach((v,i)=>{
                if(v)return;
                document.getElementById('c'+i).click();
                document.getElementById('n'+answer[i]).click();
            });
        }''')
        assert p.locator('#modalName').inner_text()=='Решено!',errors

    p.add_init_script('''(()=>{
      if (sessionStorage.getItem('v1')) return;
      sessionStorage.setItem('v1','created');
      const stat=()=>({wins:0,losses:0,best:0,flawless:0,noHints:0,time:0});
      const grid=Array.from('090130026205709018700004300040020081800047053356908204079051800003000567524806139',Number);
      grid[0]=4;
      const g={id:"0-0",grid,d:0,ms:1122,notes:Array(81).fill(0),selected:0,limited:true,
        hints:0,pencil:false,history:[[0,0,0,[]]],mistakes:0,updated:Date.now()};
      localStorage.setItem('kasumi.profile.v1',JSON.stringify({levels:{"0-1":{stars:3,best:120000}},
        attempts:{'0-0':g},last:'0-0',awards:{0:'2026-10-02'},dates:['2026-10-02'],tab:0,
        stats:Array.from({length:5},stat),prefs:{theme:'dark',sound:true,limit:true,timer:true,autoNotes:true,highlight:true}}));
    })()''')
    p.reload()
    click('resume')
    assert db()['xp']==30 and p.locator('#c0').inner_text()=='4'
    click('undo')
    assert not db()['attempts']['0-0']['grid'][0]
    click('more')
    click('redo')
    assert p.locator('#c0').inner_text()=='4'
    click('bookmark')
    click('leave')
    click('settings')
    for theme in ('winter','sakura'):
        click('theme',theme)
        assert p.locator('html').get_attribute('data-theme')==theme
    click('toggle','bold')
    click('toggle','advance')
    click('toggle','motion')
    click('close')
    fit()
    click('missions')
    assert p.locator('.award').count()==3
    click('close')
    click('nav','levels')
    click('library')
    click('list','bookmarks')
    click('level','0-0')
    click('leave')
    click('collection','mini')
    assert p.locator('.level').count()==25
    click('nav','modes')
    click('special','mini')
    click('difficulty',2)
    fit()
    assert p.locator('.cell').count()==36 and p.locator('#numbers button').count()==6
    click('more')
    click('fill')
    notes=db()['attempts']['mini-2-0']['notes']
    assert sum(n>0 for n in notes)>20
    click('undo')
    assert not any(db()['attempts']['mini-2-0']['notes'])
    click('more')
    click('redo')
    assert db()['attempts']['mini-2-0']['notes']==notes
    click('hint')
    assert p.locator('.map span').count()==36
    click('reveal')
    click('more')
    click('share')
    assert p.locator('.copyCode').input_value()=='M3001'
    click('close')
    p.reload()
    click('resume')
    assert p.locator('.cell').count()==36
    solve()
    assert db()['special']['mini']['wins']==1 and '15' in db()['awards']
    click('home')
    click('calendar')
    click('month',1)
    assert p.locator('.monthGrid button').count()>=28
    p.locator('.monthGrid button').first.tap()
    assert db()['last'].startswith("day-")
    click('leave')
    click('nav','modes')
    click('code')
    p.fill('#challenge','K1301')
    p.locator('#challengeForm button').tap()
    assert p.locator('#codeError').inner_text()
    p.fill('#challenge','S1002-3')
    p.locator('#challengeForm button').tap()
    assert db()['last']=='sprint-0-1-3'
    assert p.locator('#time').inner_text() in ('03:00','02:59')
    click('pause')
    ms=db()['attempts']['sprint-0-1-3']['ms']
    p.wait_for_timeout(500)
    assert db()['attempts']['sprint-0-1-3']['ms']==ms
    click('close')
    p.evaluate('''()=>{
        const now=performance.now.bind(performance);
        performance.now=()=>now()+181000;
    }''')
    p.get_by_text("Время вышло",exact=True).wait_for()
    assert db()['special']['sprint']['losses']==1
    click('restart')
    solve()
    click('home')
    click('nav','modes')
    click('special','one')
    click('difficulty',0)
    assert p.locator('#hint').is_disabled()
    click('number',1)
    assert p.locator('#modalName').inner_text()=='Ошибка'
    click('restart')
    solve()
    click('home')
    click('nav','modes')
    click('special','zen')
    click('difficulty',0)
    assert p.locator('#time').inner_text()==''
    for _ in range(4):
        click('hint')
        click('reveal')
    assert db()['attempts']['zen-0-0']['hints']==4
    solve()
    assert '23' in db()['awards'] and db()['xp']>100
    click('home')
    click('nav','awards')
    assert p.locator('.award').count()==30
    click('awardFilter','won')
    assert p.locator('.award').count()==len(db()['awards'])
    click('nav','stats')
    click('history')
    assert p.locator('.saveItem').count()==6
    assert not errors,errors
    b.close()
    print('OK: v1 upgrade, themes, 6x6, missions, history, calendar, bookmarks, notes, redo, challenges, sprint, one life, Zen')
