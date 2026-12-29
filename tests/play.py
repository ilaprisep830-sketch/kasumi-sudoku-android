"""End-to-end tests for the same local game assets bundled in the Android app."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'app/src/main/assets/index.html').as_uri()
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=['--no-sandbox'])
    p = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True,
                         timezone_id='Europe/Moscow', reduced_motion='reduce')
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('requestfailed', lambda r: errors.append(r.url))
    p.set_default_timeout(10000)
    p.goto(url)
    p.evaluate('document.fonts.ready')

    def click(action, val=None):
        selector = '[data-act="'+action+'"]'
        if val is not None:
            selector += '[data-val="'+str(val)+'"]'
        p.locator(selector).first.tap()

    def db():
        return p.evaluate("JSON.parse(localStorage.getItem('kasumi.profile.v1'))")

    def fit():
        for w,h in [(320,568),(360,640),(360,800),(390,844),(412,891),(480,950)]:
            p.set_viewport_size({'width':w,'height':h})
            assert p.evaluate('''() => {
              const m=document.querySelector('main');
              return m.clientWidth===m.scrollWidth && m.clientHeight===m.scrollHeight;
            }'''), (w,h)
        p.set_viewport_size({'width':390,'height':844})

    def win(id):
        # Use the normal cell/key event handlers for every remaining digit, in order.
        p.evaluate('''id=>{
          const g=JSON.parse(localStorage.getItem('kasumi.profile.v1')).attempts[id];
          const answer=Sudoku.solve(g.grid).solution;
          for(let i=0;i<81;i++)if(!g.grid[i]){
            document.getElementById('c'+i).click();
            document.getElementById('n'+answer[i]).click();
          }
        }''',id)
        assert p.locator('#modalName').inner_text() == 'Решено!'
        assert id not in db()['attempts']
        assert id in db()['levels']

    fit()
    click('choose')
    click('difficulty',0)
    assert p.locator('.cell').count()==81
    fit()
    assert p.locator('.fixed').count()==47
    click('cell',1)
    click('number',2)
    assert db()['attempts']['0-0']['grid'][1]==9
    click('cell',0)
    click('notes')
    click('number',4)
    click('number',5)
    assert db()['attempts']['0-0']['notes'][0] == 48
    click('undo')
    click('erase')
    assert db()['attempts']['0-0']['notes'][0]==0
    click('undo')
    click('notes')
    assert db()['attempts']['0-0']['notes'][0]==16
    click('pause')
    ms=db()['attempts']['0-0']['ms']
    p.wait_for_timeout(1100)
    assert db()['attempts']['0-0']['ms']==ms
    assert not p.locator('#grid').is_visible()
    click('close')
    p.evaluate('window.KasumiPause()')
    assert p.locator('#modalName').inner_text()=='Пауза'
    click('home')
    p.reload()
    click('resume')
    assert p.locator('#c0').inner_text().strip()=='4'
    click('hint')
    click('reveal')
    assert db()['attempts']['0-0']['hints']==1
    assert p.locator('#c0').inner_text()=='4'
    click('leave')
    click('daily')
    daily=db()['last']
    assert daily.startswith('day-') and len(db()['attempts'])==2
    win(daily)
    assert db()['levels'][daily]['stars']==3
    assert '0' in db()['awards'] and '1' in db()['awards']
    click('home')
    click('resume')
    assert db()['last']=='0-0'
    win('0-0')
    assert db()['levels']['0-0']['stars']==2
    click('next')
    assert db()['last']=='0-1'
    p.evaluate('''()=>{
      const g=JSON.parse(localStorage.getItem('kasumi.profile.v1')).attempts['0-1'];
      const right=Sudoku.solve(g.grid).solution[g.selected];
      const wrong=[1,2,3,4,5,6,7,8,9].filter(n=>n!==right&&!document.getElementById('n'+n).disabled);
      for(const d of wrong.slice(0,3))document.getElementById('n'+d).click();
    }''')
    assert p.locator('#modalName').inner_text()=='Три ошибки'
    assert db()['stats'][0]['losses']==1
    click('restart')
    assert db()['attempts']['0-1']['mistakes']==0
    click('leave')
    click('settings')
    click('theme','dark')
    click('toggle','limit')
    click('rules')
    click('close')
    click('close')
    p.reload()
    assert p.locator('html').get_attribute('data-theme')=='dark'
    click('nav','levels')
    click('chooseLevels')
    click('difficulty',4)
    click('book',2)
    click('page',11)
    click('level','4-299')
    assert not db()['attempts']['4-299']['limited']
    win('4-299')
    assert '12' in db()['awards']
    click('allLevels')
    click('nav','stats')
    click('filter')
    click('statChoose',4)
    assert db()['stats'][4]['wins']==1
    click('nav','awards')
    assert p.locator('.achieved').count()==len(db()['awards'])
    click('nav','home')
    click('choose')
    click('difficulty',0)
    assert db()['last']=='0-2' and '0-1' in db()['attempts']
    click('leave')
    current=p.locator('.today').get_attribute('data-val')
    click('date',current)
    assert p.locator('#modalName').inner_text()=='Задача дня'
    click('close')
    assert not errors,errors
    print('OK: 6 viewports, notes, undo, pause, independent saves, daily, hints, stars, life limit, retry, dark theme, statistics and awards')
    browser.close()
