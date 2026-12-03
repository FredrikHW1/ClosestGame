import time, json
from playwright.sync_api import sync_playwright
BASE='http://localhost:4000/?signal=ws://localhost:9000/'
S='test/out/shots/'; errors=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for (w,h,tag) in [(1366,768,'desk'),(390,844,'phone')]:
        ctx=b.new_context(viewport={'width':w,'height':h}, has_touch=(tag=='phone')); pg=ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
        pg.goto(BASE); pg.wait_for_selector('.daily-card')
        pg.click('text=PLAY TODAY\'S 5'); pg.wait_for_selector('.daily-intro'); pg.screenshot(path=S+f'd01-intro-{tag}.png')
        print(tag, 'url hash:', pg.evaluate('location.hash'))
        pg.click('.daily-intro >> text=START'); pg.wait_for_selector('.answer-field')
        pg.screenshot(path=S+f'd02-question-{tag}.png')
        guesses=['1969','12','50','3 million','100']
        for i in range(5):
            pg.wait_for_selector('.answer-field', timeout=25000)
            if i==1:
                time.sleep(1.0); pg.reload(); pg.wait_for_selector('.answer-field', timeout=8000)
                left=pg.inner_text('.cd-num'); print(tag, 'after refresh mid-question, seconds left:', left)
            if i==3 and tag=='desk':
                pg.wait_for_selector('.daily-reveal', timeout=25000); print(tag, 'timeout ->', pg.inner_text('.dr-guess'))
            else:
                pg.fill('.answer-field', guesses[i]); pg.press('.answer-field','Enter'); pg.wait_for_selector('.daily-reveal')
            time.sleep(1.2)
            if i==0: pg.screenshot(path=S+f'd03-reveal-{tag}.png')
            print(tag, f'q{i+1}:', pg.inner_text('.dr-score').replace('\n',' '), '|', pg.inner_text('.dr-answer').replace('\n',' '))
            if i==2: pg.reload(); pg.wait_for_selector('.daily-reveal'); print(tag, 'refresh on reveal keeps place:', pg.locator('.daily-reveal').count()==1)
            pg.click('.daily-reveal .btn')
        pg.wait_for_selector('.daily-results'); time.sleep(1.8); pg.screenshot(path=S+f'd04-results-{tag}.png', full_page=True)
        print(tag, 'total:', pg.inner_text('.dres-total'), '| stats:', pg.inner_text('.dres-stats').replace('\n',' '))
        pg.context.grant_permissions(['clipboard-read','clipboard-write'])
        pg.click('text=SHARE RESULT'); time.sleep(0.4); print(tag, 'toast:', pg.inner_text('.toasts'))
        if tag=='desk': print(pg.evaluate('navigator.clipboard.readText()'))
        pg.reload(); pg.wait_for_selector('.daily-results'); print(tag, 'reload after done -> results again, stats played:', pg.inner_text('.dres-stats').split('\n')[0])
        pg.click('text=HOME'); pg.wait_for_selector('.daily-card .dc-score'); print(tag, 'home card:', pg.inner_text('.daily-card').replace('\n',' | '))
        pg.screenshot(path=S+f'd05-home-{tag}.png', full_page=True)
    b.close()
print('ERRORS', len(errors)); print(*errors[:10], sep='\n')
