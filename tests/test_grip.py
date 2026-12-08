import asyncio, sys
from harness import *
from test_parity import SETUP
async def main():
    serve(); ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=950)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 640}, {}])
        p2 = await pg.locator("#paper p[data-para-index='2']").bounding_box()
        await pg.mouse.move(p2["x"] + p2["width"] - 40, p2["y"] + 8); await pg.wait_for_timeout(120)
        tb = await pg.locator("#paper p[data-para-index='2'] .para-tools").bounding_box()
        # 막대까지 천천히 올라가도 사라지지 않음
        await pg.mouse.move(tb["x"] + tb["width"] / 2, tb["y"] + tb["height"] / 2, steps=12); await pg.wait_for_timeout(120)
        vis = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper p[data-para-index=\"2\"] .para-tools')).display")
        print("toolbar stays while moving up:", vis); ok &= vis == "flex"
        g = await pg.locator("#paper p[data-para-index='2'] .grip-out").bounding_box()
        print("grip left of toolbar:", g["x"] + g["width"] <= tb["x"]); ok &= g["x"] + g["width"] <= tb["x"]
        await pg.screenshot(path="out/grip.png", clip={"x": g["x"] - 20, "y": tb["y"] - 10, "width": tb["x"] + tb["width"] - g["x"] + 40, "height": p2["y"] + p2["height"] - tb["y"] + 20})
        # 끌어서 이동 동작
        await pg.mouse.move(g["x"] + g["width"] / 2, g["y"] + g["height"] / 2); await pg.mouse.down()
        p4 = await pg.locator("#paper p[data-para-index='4']").bounding_box()
        await pg.mouse.move(p4["x"] + 40, p4["y"] + p4["height"] - 1, steps=10); await pg.mouse.up()
        order = await pg.evaluate("() => state.text.split(/\\n\\n+/)[4].slice(0, 6)")
        print("moved:", order); ok &= order.startswith("민호")
        print([e for e in errors if "404" not in e]); ok &= not [e for e in errors if "404" not in e]
        await b.close()
    print("OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
asyncio.run(main())
