import time, sys
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]; log=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    def mk(n):
        ctx=b.new_context(viewport={'width':1366,'height':768}); pg=ctx.new_page()
        pg.on('pageerror', lambda e, n=n: errors.append(f'{n}: {e}'))
        pg.on('console', lambda m, n=n: errors.append(f'{n}: {m.text}') if m.type=='error' else None)
        return pg
    host=mk('host'); host.goto(BASE); host.wait_for_selector('.home'); time.sleep(0.5); host.screenshot(path=S+'p01-home.png')
    host.fill('#nick','Ms Berg'); host.click('text=HOST A ROOM'); host.wait_for_selector('.lobby', timeout=15000)
    code=host.evaluate('location.hash').strip('#'); print('room', code)
    names=['Oskar','Leah','Sindre']; ps=[]
    for i,n in enumerate(names):
        pg=mk(n); pg.goto(BASE+'#'+code); pg.wait_for_selector('.home'); pg.fill('#nick',n)
        for _ in range(i+2): pg.click('[aria-label="Next"]')
        t=time.time(); pg.click('text=JOIN GAME'); pg.wait_for_selector('.lobby', timeout=25000); print(f'{n} joined via WebRTC in {time.time()-t:.1f}s')
        ps.append(pg)
    host.click('.seg button:has-text("2")'); time.sleep(0.2)   # hearts 2 (first seg) -- clicks first "2"
    time.sleep(0.8); host.screenshot(path=S+'p02-lobby-host.png'); ps[0].screenshot(path=S+'p03-lobby-player.png')
    host.click('text=START GAME'); host.wait_for_selector('.intro', timeout=8000); time.sleep(0.5); host.screenshot(path=S+'p04-intro.png')
    allp=[host]+ps
    rnd=0
    while rnd < 30:
        try: host.wait_for_selector('.answer-field, .podium', timeout=30000)
        except Exception as e: print('stuck', e); break
        if host.locator('.podium').count(): break
        rnd+=1
        time.sleep(0.4)
        if rnd==2:
            ps[1].reload(); ps[1].wait_for_selector('.answer-field, .locked-card', timeout=25000); print('player refresh mid-question: back in')
        if rnd==3:
            host.reload(); host.wait_for_selector('.answer-field, .locked-card, .reveal, .intro', timeout=25000); print('host refresh mid-game: restored', host.locator('.prow').count(), 'players')
            host.wait_for_selector('.answer-field', timeout=25000)
        # Sindre (index 3) always guesses terribly; others vary
        for k,pg in enumerate(allp):
            try:
                if not pg.locator('.answer-field').count(): continue
                v = '999999999' if k==3 else str(10*(k+1)*rnd)
                pg.fill('.answer-field', v, timeout=3000); pg.press('.answer-field','Enter', timeout=3000)
            except Exception as e: log.append(f'r{rnd} k{k} skip')
        if rnd==1: time.sleep(0.3); host.screenshot(path=S+'p05-question.png')
        host.wait_for_selector('.reveal', timeout=30000)
        time.sleep(5.2 if rnd<3 else 6.5)
        host.screenshot(path=S+f'p06-reveal-r{rnd}.png')
        if rnd==2: ps[2].screenshot(path=S+f'p07-reveal-r{rnd}-victim.png')
        host.wait_for_selector('.survivors, .podium', timeout=25000)
        if host.locator('.survivors').count(): time.sleep(1.2); host.screenshot(path=S+f'p08-survivors-r{rnd}.png')
        if host.locator('.survivors').count() and rnd>=2: ps[2].screenshot(path=S+f'p09-ghost-view-r{rnd}.png')
    print('rounds played', rnd)
    host.wait_for_selector('.podium', timeout=30000); time.sleep(3.5); host.screenshot(path=S+'p10-podium.png'); ps[2].screenshot(path=S+'p11-podium-player.png')
    host.click('text=PLAY AGAIN'); ps[0].wait_for_selector('.intro', timeout=8000); print('rematch reached players')
    host.click('button:has-text("END")'); ps[0].wait_for_selector('.lobby', timeout=8000); print('end -> lobby ok')
    host.click('[aria-label="Leave room"]'); host.click('text=YES'); ps[0].wait_for_selector('.home', timeout=8000); print('host closed room -> players back home:', ps[0].inner_text('.toasts'))
    b.close()
print('LOG', log); print('ERRORS', len(errors)); print(*errors[:15], sep='\n')
