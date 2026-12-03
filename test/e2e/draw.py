import time
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    def mk(n,w=1400,h=900, touch=False):
        pg=b.new_context(viewport={'width':w,'height':h}, has_touch=touch).new_page()
        pg.on('pageerror', lambda e,n=n: errors.append(f'{n}: {e}'))
        pg.on('console', lambda m,n=n: errors.append(f'{n}: {m.text}') if m.type=='error' and '404' not in m.text else None)
        return pg
    h=mk('host'); h.goto(BASE); h.wait_for_selector('.home'); h.fill('#nick','Fredrik')
    h.click('.editor-tabs >> text=DRAW'); h.screenshot(path=S+'p00-tab.png')
    h.click('[aria-label="Draw a new character"]'); h.wait_for_selector('.pe-board'); time.sleep(0.5)
    box=h.locator('.pe-board').bounding_box(); c=box['width']/16
    def cell(x,y): return box['x']+(x+.5)*c, box['y']+(y+.5)*c
    def stroke(pts):
        h.mouse.move(*cell(*pts[0])); h.mouse.down()
        for q in pts[1:]: h.mouse.move(*cell(*q), steps=3)
        h.mouse.up()
    # outline a head with mirror on (draw left half only), fill inside
    h.click('[aria-label="Colour k"]')
    stroke([(4,3),(7,3)]); stroke([(3,4),(3,12)]); stroke([(4,13),(7,13)]); stroke([(4,4),(4,4)]); stroke([(4,12),(4,12)])
    h.click('[aria-label="Your colour"]'); h.click('[aria-label="Fill"]'); h.mouse.click(*cell(7,8))
    h.click('[aria-label="Pencil"]'); h.click('[aria-label="Colour w"]'); stroke([(5,6),(6,6)]); h.click('[aria-label="Colour k"]'); stroke([(6,7),(6,7)])
    h.click('[aria-label="Colour r"]'); stroke([(6,10),(7,10)])
    stroke([(0,0),(1,1)]); h.click('[aria-label="Undo"]')
    rows=h.evaluate("""() => { const svg=document.querySelector('.pe-board'); return svg.querySelectorAll('path').length }""")
    print('board paths:', rows)
    h.screenshot(path=S+'p01-editor.png')
    h.fill('#pe-name','Blob'); h.click('text=SAVE & USE'); time.sleep(0.3)
    print('draw row:', h.inner_text('.draw-row'), '| label:', h.inner_text('.editor-kind'))
    h.click('.editor-tabs >> text=HAT'); h.click('.picker-hat .pick >> nth=3'); h.click('.editor-tabs >> text=COLOUR'); h.click('.swatch >> nth=4')
    h.screenshot(path=S+'p02-home.png')
    px=h.evaluate("JSON.parse(localStorage.getItem('closest:profile')).avatar.px"); print('profile px:', px)
    h.reload(); h.wait_for_selector('.home'); print('after reload tab:', h.inner_text('.editor-tabs .on'), '| saved drawings:', h.locator('.picker-mine .pick:not(.draw-new)').count())
    h.click('text=HOST A ROOM'); h.wait_for_selector('.lobby', timeout=15000); code=h.evaluate('location.hash').strip('#')
    pl=mk('player'); pl.goto(BASE+'#'+code); pl.wait_for_selector('.home'); pl.fill('#nick','Oskar'); pl.click('text=JOIN GAME'); pl.wait_for_selector('.lobby', timeout=25000); time.sleep(0.6)
    mine=h.evaluate("()=>document.querySelector('.editor-preview svg')?.innerHTML") 
    seen=pl.evaluate("()=>[...document.querySelectorAll('.lobby svg.avatar')].map(s=>s.innerHTML)")
    hostsvg=h.evaluate("()=>[...document.querySelectorAll('.lobby svg.avatar')].map(s=>s.innerHTML)")
    print('player sees host drawing:', any(s in hostsvg for s in seen) and len(set(seen))>=2)
    pl.screenshot(path=S+'p03-lobby-player.png')
    ph=mk('phone',390,844,True); ph.goto(BASE); ph.wait_for_selector('.home'); ph.click('.editor-tabs >> text=DRAW'); ph.click('[aria-label="Draw a new character"]'); ph.wait_for_selector('.pe-board')
    ph.click('.pe-templates >> text=Frog'); time.sleep(0.2)
    print('phone overflow:', ph.evaluate('document.querySelector(".pixel-editor").scrollWidth > innerWidth'))
    ph.screenshot(path=S+'p04-phone.png')
    b.close()
print('ERRORS', len(errors)); print(*errors[:10], sep='\n')
