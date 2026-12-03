import time
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]
def lobby_list(pg):
    pg.click('.public-panel button[aria-label="Refresh the list"]'); time.sleep(0.8)
    return pg.inner_text('.public-panel').replace('\n',' | ')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
    def mk(n, w=1500, h=900):
        ctx=b.new_context(viewport={'width':w,'height':h}); pg=ctx.new_page()
        pg.on('pageerror', lambda e, n=n: errors.append(f'{n}: {e}'))
        pg.on('console', lambda m, n=n: errors.append(f'{n}: {m.text}') if m.type=='error' else None)
        return pg
    viewer=mk('viewer'); viewer.goto(BASE); viewer.wait_for_selector('.public-panel'); time.sleep(1.2)
    print('empty list:', viewer.inner_text('.public-panel').replace('\n',' | '))
    viewer.screenshot(path=S+'pub01-home-wide.png')
    host=mk('host'); host.goto(BASE); host.wait_for_selector('.home'); host.fill('#nick','Fredrik')
    host.click('text=HOST A ROOM'); host.wait_for_selector('.lobby', timeout=15000)
    code=host.evaluate('location.hash').strip('#')
    print('private status:', host.inner_text('.settings .set-help >> nth=-1'))
    print('listed while private?', code in lobby_list(viewer))
    host.click('[aria-label="Room visibility"] >> text=PUBLIC'); host.wait_for_selector('text=Listed on the start screen', timeout=6000)
    print('host status:', host.inner_text('.settings .set-help >> nth=-1'))
    print('list now:', lobby_list(viewer)); viewer.screenshot(path=S+'pub02-listed.png'); host.screenshot(path=S+'pub03-host-public.png')
    viewer.fill('#nick','Oskar'); viewer.click('.pub-row >> text=JOIN'); viewer.wait_for_selector('.lobby', timeout=25000)
    print('joined from list, players:', host.locator('.ptile:not(.empty)').count())
    time.sleep(1.6)
    v2=mk('v2'); v2.goto(BASE); v2.wait_for_selector('.pub-row', timeout=8000); print('player count updated:', v2.inner_text('.pub-row').replace('\n',' | '))
    host.click('text=LOCK'); time.sleep(1.8); print('locked ->', host.inner_text('.settings .set-help >> nth=-1'), '| list:', lobby_list(v2))
    host.click('text=UNLOCK'); time.sleep(1.0); print('unlocked -> list:', lobby_list(v2))
    host.click('text=START GAME'); time.sleep(2.5); print('in game -> list:', lobby_list(v2))
    v2.screenshot(path=S+'pub04-playing.png')
    host.click('button:has-text("END")'); time.sleep(0.5)
    host.click('[aria-label="Leave room"]'); host.click('text=YES'); time.sleep(1.5)
    print('host left -> list:', lobby_list(v2))
    b.close()
print('ERRORS', len(errors)); print(*errors[:10], sep='\n')
