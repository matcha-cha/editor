import asyncio, sys
from harness import *
from test_parity import SETUP
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 640}, {"photos": True}])
        await pg.click('#paper .photo-node[data-photo-id="p2"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-photo-art="left"]'); await pg.wait_for_timeout(300)
        total0 = await pg.evaluate("() => $('paper').offsetWidth")
        h = await pg.locator("#paper .art-handle").bounding_box()
        check("boundary handle shown at photo edge", h is not None, h)
        await pg.locator("#previewarea").screenshot(path="out/handle.png")
        await pg.mouse.move(h["x"] + h["width"] / 2, h["y"] + h["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(h["x"] + h["width"] / 2 + 80, h["y"] + h["height"] / 2, steps=8); await pg.mouse.up()
        await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => ({mode: state.style.bgSizeMode, size: state.style.bgSize, w: $('paper').offsetWidth, img: Math.round(document.querySelector('#paper .page-bg img').offsetWidth)})")
        check("dragging boundary: canvas width kept, photo share grows", st["mode"] == "manual" and st["w"] == total0 and st["img"] > 0 and st["size"] > 35, (total0, st))
        txt = await pg.inner_text("#controls")
        check("panel shows current share and reset button", "사진 " in txt and "자동으로 되돌리기" in txt, txt[:200])
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        cmp = exp if abs(prev.size[0] - exp.size[0]) <= 1 else exp.resize(prev.size, Image.LANCZOS)
        same, frac, _ = diff(prev, cmp)
        check("after drag: preview = export (handle not saved)", same and frac < 0.03, frac)
        await pg.click("#artAuto"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.style.bgSizeMode, $('paper').querySelector('.typeset-body').offsetWidth]")
        check("back to auto restores original text column", st[0] == "auto" and st[1] == 528, st)
        h0 = await pg.evaluate("() => history.length")
        # 사진 선택 후 다른 곳 누르면 도구막대 사라짐
        await pg.evaluate("() => { state.style.bgImage = ''; render(); }")
        await pg.click('#paper .photo-node[data-photo-id="p1"]'); await pg.wait_for_timeout(150)
        await pg.click("#paper p[data-para-index='0']"); await pg.wait_for_timeout(150)
        check("clicking elsewhere removes photo toolbar", await pg.evaluate("() => !document.querySelector('#paper .obj-tools')"))
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
asyncio.run(main())
