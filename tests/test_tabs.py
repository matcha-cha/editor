import asyncio
from harness import *
from test_parity import SETUP
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
        await pg.evaluate(SETUP, [{"font": "serif", "width": 720}, {}])
        js = "() => { const s = document.querySelector('.settings').getBoundingClientRect().top, pr = document.querySelector('.preview').getBoundingClientRect(); return {y: scrollY, settingsTop: Math.round(s), previewTop: Math.round(pr.top), previewBottom: Math.round(pr.bottom)} }"
        # 1) looking at the top of the page: tabs must not move the page
        await pg.evaluate("() => window.scrollTo(0, 0)")
        for t in ["paragraph", "design"]:
            await pg.locator(f'#mobiletabs [data-tab="{t}"]').tap(); await pg.wait_for_timeout(250)
            print('top', t, await pg.evaluate(js))
        # 2) scrolled deep into a long panel: new panel starts right under the sticky preview
        await pg.locator('#mobiletabs [data-tab="type"]').tap(); await pg.wait_for_timeout(250)
        await pg.evaluate("() => window.scrollTo(0, 1400)")
        for t in ["paragraph", "dialogue", "people", "theme", "insert", "design", "type"]:
            await pg.locator(f'#mobiletabs [data-tab="{t}"]').tap(); await pg.wait_for_timeout(250)
            r = await pg.evaluate(js)
            ok = abs(r['settingsTop'] - r['previewBottom']) <= 2
            print('deep', t, r, 'OK' if ok else 'BAD')
            await pg.evaluate("() => window.scrollBy(0, 300)")
        await pg.screenshot(path='out/mobile_sticky.png')
        print('errors', [e for e in errors if '404' not in e])
        await b.close()
if __name__ == "__main__":
    asyncio.run(main())
