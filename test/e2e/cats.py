import time, json
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    def mk(n, w=1400, h=900):
        ctx=b.new_context(viewport={'width':w,'height':h}); pg=ctx.new_page()
        pg.on('pageerror', lambda e, n=n: errors.append(f'{n}: {e}'))
        pg.on('console', lambda m, n=n: errors.append(f'{n}: {m.text}') if m.type=='error' else None)
        return pg
    host=mk('host'); host.goto(BASE); host.wait_for_selector('.home'); host.fill('#nick','Fredrik')
    host.screenshot(path=S+'c00-home.png')
    host.click('.my-cats-btn'); host.wait_for_selector('.cat-editor'); host.screenshot(path=S+'c01-editor-empty.png')
    host.click('.ce-ideas >> text=+ Our class'); host.wait_for_selector('#ce-text')
    qs=[('How many students are in our class?','27','students','Five of us were born in May!',False),
        ('What year was our school built?','1962','','',True),
        ('How many minutes is lunch break?','30','minutes','',False)]
    for t,a,u,f,y in qs:
        host.fill('#ce-text',t); host.fill('#ce-answer',a)
        if y: host.check('.ce-check input')
        else: host.fill('#ce-unit',u)
        host.fill('#ce-fact',f); host.press('#ce-fact','Enter'); time.sleep(0.15)
        if y: host.uncheck('.ce-check input')
    print('questions listed:', host.locator('.ce-questions li').count())
    host.fill('#ce-answer','abc'); print('bad answer hint:', host.inner_text('.ce-form-foot').replace('\n',' | ')); host.fill('#ce-answer','')
    host.locator('[aria-label="Edit question"]').nth(2).click(); host.fill('#ce-answer','45'); host.click('.ce-form >> text=SAVE'); time.sleep(0.1)
    print('edited:', host.inner_text('.ce-questions li >> nth=2').replace('\n',' '))
    host.screenshot(path=S+'c02-editor-filled.png')
    host.context.grant_permissions(['clipboard-read','clipboard-write'])
    host.click('text=COPY SHARE CODE'); time.sleep(0.2); code=host.evaluate('navigator.clipboard.readText()'); print('share code starts:', code[:24], len(code))
    host.click('text=IMPORT A CODE'); host.fill('.ce-import-field', code); host.click('.ce-import .btn:not(.ghost)'); time.sleep(0.2)
    print('cats after import:', host.locator('.ce-cat').count(), '|', host.inner_text('.toasts').replace('\n',' '))
    host.click('.ce-cat >> nth=1'); host.click('text=DELETE CATEGORY'); host.click('text=SURE? TAP AGAIN'); print('cats after delete:', host.locator('.ce-cat').count())
    host.click('[aria-label="Close"]'); print('home button:', host.inner_text('.my-cats-btn').replace('\n',' '))
    host.reload(); host.wait_for_selector('.my-cats-btn'); print('after reload:', host.inner_text('.my-cats-btn').replace('\n',' '))
    host.click('text=HOST A ROOM'); host.wait_for_selector('.lobby', timeout=15000)
    code=host.evaluate('location.hash').strip('#')
    print('lobby cats on:', [x.strip() for x in host.locator('.cat-pick.on').all_inner_texts()])
    print('in play:', host.inner_text('.cat-head'))
    host.click('text=ONLY MINE'); time.sleep(0.3); print('only mine ->', host.locator('.cat-pick.on').all_inner_texts(), host.inner_text('.cat-head').replace('\n',' '))
    host.screenshot(path=S+'c03-lobby.png')
    pl=mk('player'); pl.goto(BASE+'#'+code); pl.wait_for_selector('.home'); pl.fill('#nick','Oskar'); pl.click('text=JOIN GAME'); pl.wait_for_selector('.lobby', timeout=25000)
    print('player sees chips:', pl.locator('.cat-pick.on').all_inner_texts())
    # live edit from lobby: add a question
    host.click('text=EDIT MY CATEGORIES'); host.fill('#ce-text','How many windows are in our classroom?'); host.fill('#ce-answer','6'); host.press('#ce-answer','Enter'); host.click('[aria-label="Close"]'); time.sleep(0.4)
    print('after live edit:', host.inner_text('.cat-head').replace('\n',' '))
    host.click('[aria-label="Seconds"] >> text=10s') if host.locator('[aria-label="Seconds"]').count() else host.click('.set-row:has-text("Seconds") >> text=10')
    host.click('text=START GAME'); host.wait_for_selector('.intro', timeout=8000); time.sleep(0.4)
    print('intro badge:', pl.inner_text('.intro .cat-badge').replace('\n',' | ')); pl.screenshot(path=S+'c04-intro.png')
    pl.wait_for_selector('.answer-field', timeout=8000); print('question:', pl.inner_text('.q-text'))
    # player types but never presses enter; host locks in
    pl.fill('.answer-field','42'); host.wait_for_selector('.answer-field'); host.fill('.answer-field','7'); host.press('.answer-field','Enter')
    print('hint:', pl.inner_text('.parse-hint'))
    pl.screenshot(path=S+'c05-typing.png')
    pl.wait_for_selector('.reveal, .numberline, .nl', timeout=20000); time.sleep(4)
    txt=pl.inner_text('.stage'); print('reveal mentions 42:', '42' in txt, '| no-answer line:', 'No answer' in txt)
    pl.screenshot(path=S+'c06-reveal.png')
    b.close()
print('ERRORS', len(errors)); print(*errors[:10], sep='\n')
