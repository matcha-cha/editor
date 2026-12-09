"""칸 구분선이 끊기지 않음 + 배경 사진 덮는 색(검은색) 선택"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.wait_for_timeout(300)
        for col in ["source", "preview"]:
            gaps = await pg.evaluate("""(c) => { const col = document.querySelector('.column.' + c), r = col.getBoundingClientRect();
              return [...col.querySelectorAll(':scope > .sectionhead, :scope > .bottom, :scope > .previewfoot, :scope > .page-nav')].map(e => Math.round(r.right - e.getBoundingClientRect().right)) }""", col)
            check(f"{col}: head/foot lines reach the divider", gaps and all(g <= 1 for g in gaps), gaps)
        # 덮는 색
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        from PIL import Image; Image.new("RGB", (300, 200), (230, 230, 230)).save("/tmp/bgd.png")
        await pg.evaluate("() => choose('background')"); await pg.wait_for_timeout(200)
        await pg.set_input_files("#bgUpload", "/tmp/bgd.png"); await pg.wait_for_timeout(800)
        await pg.evaluate("() => { state.style.bgArea = 'full'; state.style.bgDim = 60; render(); panel(); }"); await pg.wait_for_timeout(200)
        sel = pg.locator('#controls select[data-key="bgDimColor"]')
        check("overlay color select shown", await sel.count() == 1)
        await sel.select_option("#000000"); await pg.wait_for_timeout(300)
        bg = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper .page-bg-dim')).backgroundColor")
        check("overlay is black", bg == "rgb(0, 0, 0)", bg)
        check("hint about light text", "글자색을 밝게" in await pg.locator("#controls").inner_text())
        await pg.evaluate("() => { state.style.color = '#f0f0f0'; render(); }")
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export (black overlay)", same and frac is not None and frac < 0.01, frac)
        await sel.select_option(""); await pg.wait_for_timeout(200)
        bg = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper .page-bg-dim')).backgroundColor")
        bgc = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper')).backgroundColor")
        check("back to background color", bg == bgc, [bg, bgc])
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
