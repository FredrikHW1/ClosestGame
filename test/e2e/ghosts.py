# Ghost guesses are private, and every new screen opens scrolled to the top.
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
        vp={'width':390,'height':664} if phone else {'width':1366,'height':768}
        pg=b.new_context(viewport=vp, has_touch=phone, is_mobile=phone).new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        return pg
    y=lambda pg: pg.evaluate('Math.round(scrollY)')
    bottom=lambda pg: (pg.evaluate('scrollTo(0, document.documentElement.scrollHeight)'), time.sleep(0.2), y(pg))[2]
    host=mk(True); host.goto(BASE); host.wait_for_selector('.home'); time.sleep(0.4)
    check('home opens at the top (phone)', y(host)==0, y(host))
    host.fill('#nick','Host')
    was=bottom(host); host.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('HOST A ROOM')).click()")
    host.wait_for_selector('.lobby', timeout=15000); time.sleep(0.2); check('host a room -> top', y(host)==0 and was>0, f'{was} -> {y(host)}')
    code=host.evaluate('location.hash').strip('#'); ps=[]
    for n,phone in (('Anna',False),('Bo',True),('Ghosty',True)):
        pg=mk(phone); pg.goto(BASE+'#'+code); pg.wait_for_selector('.home'); pg.fill('#nick',n)
        was=bottom(pg); pg.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('JOIN GAME')).click()")
        pg.wait_for_selector('.lobby', timeout=25000); time.sleep(0.2); check(f'{n} join -> top', y(pg)==0, f'{was} -> {y(pg)}'); ps.append(pg)
    anna,bo,gh=ps; allp=[host,anna,bo,gh]
    was=[bottom(pg) for pg in allp]
    host.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('START GAME')).click()")
    for pg in allp: pg.wait_for_selector('.intro', timeout=8000)
    time.sleep(0.2); check('start game -> top for everyone', all(y(pg)==0 for pg in allp), f'{was} -> {[y(pg) for pg in allp]}')
    def answer(pg,v): pg.wait_for_selector('.answer-field', timeout=40000); pg.fill('.answer-field',v); pg.press('.answer-field','Enter'); pg.wait_for_selector('.locked-card')
    out=False
    for rnd in range(1,12):
        for pg in allp: pg.wait_for_selector('.answer-field', timeout=40000)
        if rnd==1:
            time.sleep(0.3); bo.screenshot(path=S+'g00-question-phone.png')
            check('question text visible on phone', bo.evaluate("document.querySelector('.q-text').getBoundingClientRect().top>=0"), f'scroll {y(bo)}')
        out=gh.locator('.ghost-banner').count()>0
        if out: break
        # everyone else ties on the same guess, so only Ghosty loses hearts
        answer(gh,'-999999999'); answer(host,'50'); answer(anna,'50'); answer(bo,'50')
        host.wait_for_selector('.reveal', timeout=30000)
    check('Ghosty was knocked out', out)
    gh.screenshot(path=S+'g01-ghost-asking.png')
    answer(gh,'77'); time.sleep(0.8)
    row=lambda pg: pg.locator('.prow', has_text='Ghosty').locator('.pstatus').inner_html()
    check('ghost sees own lock-in', 'check' in row(gh) or 'st-check' in row(gh))
    for n,pg in (('host',host),('Anna',anna),('Bo',bo)): check(f'{n} sees no status for the ghost', row(pg)=='', row(pg)[:60])
    for pg,v in ((host,'50'),(anna,'51'),(bo,'52')): answer(pg,v)
    for pg in allp: pg.wait_for_selector('.reveal', timeout=30000)
    time.sleep(1.6)
    c=lambda pg: (pg.locator('.guess').count(), pg.locator('.guess.ghost').count())
    for n,pg in (('host',host),('Anna',anna),('Bo',bo)): check(f'{n} reveal hides the ghost', c(pg)==(3,0), c(pg))
    check('ghost sees own guess on the line', c(gh)==(4,1), c(gh))
    time.sleep(3.2); anna.screenshot(path=S+'g02-reveal-alive.png'); gh.screenshot(path=S+'g03-reveal-ghost.png')
    check('ghost result line', 'Ghost guess' in gh.inner_text('.mine'), gh.inner_text('.mine'))
    b.close()
print('ERRORS', len(errors), *errors[:5]); print('FAILS', fails or 'none')
