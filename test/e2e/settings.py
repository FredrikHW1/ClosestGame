# Exact lobby settings (arrow keys, typing, hold, touch) and the pace of fast / normal / slow.
import time
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]; fails=[]
def check(name, ok, extra=''):
    print('ok  ' if ok else 'FAIL', name, extra)
    if not ok: fails.append(name)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    def mk(phone=False):
        pg=b.new_context(viewport={'width':390,'height':844} if phone else {'width':1366,'height':768}, has_touch=phone, is_mobile=phone).new_page()
        pg.on('pageerror', lambda e: errors.append(str(e))); return pg
    host=mk(); host.goto(BASE); host.wait_for_selector('.home'); host.fill('#nick','Host'); host.click('text=HOST A ROOM'); host.wait_for_selector('.lobby', timeout=15000)
    code=host.evaluate('location.hash').strip('#')
    pl=mk(True); pl.goto(BASE+'#'+code); pl.wait_for_selector('.home'); pl.fill('#nick','Phone'); pl.click('text=JOIN GAME'); pl.wait_for_selector('.lobby', timeout=25000)
    SEC='[aria-label="Seconds to guess"]'; HE='[aria-label="Hearts each"]'; CUT='[aria-label="Players losing a heart"]'
    def val(sel): time.sleep(0.5); return host.input_value(sel), pl.input_value(sel)
    for label,key,n,want in (('up','ArrowUp',1,'21'),('right','ArrowRight',2,'23'),('down','ArrowDown',12,'11'),('left','ArrowLeft',20,'5'),('page up','PageUp',1,'15')):
        host.focus(SEC)
        for _ in range(n): host.keyboard.press(key)
        v=val(SEC); check(f'seconds: {label} x{n} -> {want} for both', v==(want,want), v)
    host.fill(SEC,'45'); v=val(SEC); check('typed 45', v==('45','45'), v)
    host.fill(SEC,'999'); host.keyboard.press('Enter'); v=val(SEC); check('999 is capped at 120', v==('120','120'), v)
    host.fill(SEC,''); host.keyboard.press('Enter'); v=val(SEC); check('empty goes back', v==('120','120'), v)
    host.fill(SEC,'20'); val(SEC)
    host.click('[aria-label="Seconds to guess: more"]'); host.keyboard.press('ArrowUp'); v=val(SEC); check('click > then arrow key', v==('22','22'), v)
    box=host.locator('[aria-label="Seconds to guess: more"]').bounding_box(); host.mouse.move(box['x']+8,box['y']+8); host.mouse.down(); time.sleep(1.2); host.mouse.up()
    a=int(val(SEC)[0]); time.sleep(0.4); check('holding runs, letting go stops', 28<a<45 and int(val(SEC)[0])==a, a)
    host.fill(HE,'1'); v=val(HE); check('hearts 1', v==('1','1'), v)
    check('cut starts at 25%', val(CUT)==('25','25'))
    host.focus(CUT); [host.keyboard.press('ArrowUp') for _ in range(8)]; v=val(CUT); check('cut 33%', v==('33','33'), v)
    host.click('.cut-pick [aria-label="players"]'); v=val(CUT); check('cut by players', v==('1','1'), v)
    host.click('.cut-pick [aria-label="percent"]'); v=val(CUT); check('percent remembers 33', v==('33','33'), v)
    check('player cannot change settings', pl.locator('.stepper button').count()==0 and pl.locator(SEC).is_disabled())
    host.locator('.settings').screenshot(path=S+'s01-settings-desk.png'); pl.locator('.settings').screenshot(path=S+'s02-settings-player.png')
    check('no overflow', all(not x.evaluate('document.documentElement.scrollWidth>innerWidth+1') for x in (host,pl)))
    host.fill(HE,'5'); host.fill(SEC,'30'); time.sleep(0.4)
    times={}
    for speed in ('fast','normal','slow'):
        host.click(f'[aria-label="Game speed"] >> text={speed.upper()}'); time.sleep(0.3)
        print('    ', host.locator('.set-help', has_text='Speed is').inner_text())
        if speed=='normal': host.locator('.settings').screenshot(path=S+'s03-settings-normal.png')
        host.click('text=START GAME'); host.wait_for_selector('.intro', timeout=8000); t=time.time(); host.wait_for_selector('.answer-field', timeout=15000); intro=time.time()-t
        for pg,v in ((pl,'7'),(host,'8')): pg.wait_for_selector('.answer-field'); pg.fill('.answer-field',v); pg.press('.answer-field','Enter')
        t=time.time(); host.wait_for_selector('.reveal', timeout=15000)
        host.wait_for_selector('.answer-card', timeout=15000); ans=time.time()
        host.wait_for_selector('.survivors', timeout=20000); fact=time.time()-ans; sv=time.time()
        host.wait_for_selector('.intro', timeout=20000); standings=time.time()-sv; host.wait_for_selector('.answer-field', timeout=15000); times[speed]=time.time()-t
        print(f'     {speed}: intro {intro:.1f}s, answer on screen {fact:.1f}s, survivors {standings:.1f}s, between questions {times[speed]:.1f}s')
        host.click('button:has-text("END")'); host.wait_for_selector('.lobby'); pl.wait_for_selector('.lobby')
    check('fast < normal < slow', times['fast']<times['normal']-2<times['slow']-4, times)
    # host on a phone: tap, no keyboard, starting right after a change keeps it
    ph=mk(True); ph.goto(BASE); ph.wait_for_selector('.home'); ph.fill('#nick','PhoneHost'); ph.tap('text=HOST A ROOM'); ph.wait_for_selector('.lobby', timeout=15000)
    for _ in range(3): ph.tap('[aria-label="Seconds to guess: less"]')
    time.sleep(0.4); check('phone: 3 taps = 3 steps', ph.input_value(SEC)=='17', ph.input_value(SEC)); check('phone: tapping opens no keyboard', ph.evaluate("document.activeElement.tagName")!='INPUT')
    ph.locator('.settings').screenshot(path=S+'s04-settings-phone.png'); check('phone: no overflow', not ph.evaluate('document.documentElement.scrollWidth>innerWidth+1'))
    b.close()
print('ERRORS', len(errors), *errors[:5]); print('FAILS', fails or 'none')
