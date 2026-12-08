import asyncio, sys
from harness import *
from test_parity import SETUP
async def main():
    serve(); ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=950)
        await pg.evaluate(SETUP, [{"font": "serif"}, {}])
        await pg.click('#nav [data-tab="paragraph"]')
        q = "() => [...document.querySelectorAll('#controls .inactive input[type=range]')].map(e => e.dataset.key)"
        r0 = await pg.evaluate(q)
        await pg.select_option('select[data-key="columns"]', "2"); await pg.wait_for_timeout(150)
        r1 = await pg.evaluate(q)
        await pg.select_option('select[data-key="writing"]', "vertical"); await pg.wait_for_timeout(150)
        r2 = await pg.evaluate(q)
        print(r0, r1, r2, [e for e in errors if '404' not in e])
        ok = r0 == ["columnGap", "verticalHeight"] and r1 == ["verticalHeight"] and r2 == ["columnGap"]
        await b.close()
    print("OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
asyncio.run(main())
