"""구분선과 HTML이 같은 자리에 있을 때 구분선을 HTML 아래로 끌어 넣기"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
ORDER = "() => [...document.querySelectorAll('#paper .typeset-body > *')].map(e => e.dataset.dividerId ? 'D' : e.dataset.htmlId ? 'H' : e.dataset.photoId ? 'P' : 'p' + e.dataset.paraIndex).slice(0, 6).join(' ')"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { state.dividers = [{id: 'd1', at: 1, kind: 'stars', gap: 12}]; state.htmlBlocks = [{id: 'h1', at: 1, html: '<div style=\"border:2px solid;padding:20px\">HTML 블록</div>'}]; render(); }")
        await pg.wait_for_timeout(200)
        check("start: divider above html", (await pg.evaluate(ORDER)).startswith("p0 D H p1"), await pg.evaluate(ORDER))
        dv = await pg.locator("#paper .ornament-node").bounding_box()
        hb = await pg.locator("#paper .html-block").bounding_box()
        await pg.mouse.move(dv["x"] + dv["width"] / 2, dv["y"] + dv["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(hb["x"] + hb["width"] / 2, hb["y"] + hb["height"] - 3, steps=10); await pg.wait_for_timeout(150)
        guide = await pg.evaluate("() => document.querySelector('#paper .html-block').classList.contains('drop-obj-after')")
        await pg.mouse.up(); await pg.wait_for_timeout(250)
        check("guide shows under the html block", guide)
        check("divider now below html", (await pg.evaluate(ORDER)).startswith("p0 H D p1"), await pg.evaluate(ORDER))
        # 다시 HTML 위로
        dv = await pg.locator("#paper .ornament-node").bounding_box()
        hb = await pg.locator("#paper .html-block").bounding_box()
        await pg.mouse.move(dv["x"] + dv["width"] / 2, dv["y"] + dv["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(hb["x"] + hb["width"] / 2, hb["y"] + 3, steps=10); await pg.wait_for_timeout(150); await pg.mouse.up(); await pg.wait_for_timeout(250)
        check("divider back above html", (await pg.evaluate(ORDER)).startswith("p0 D H p1"), await pg.evaluate(ORDER))
        # 문단 사이로 옮기기는 그대로
        dv = await pg.locator("#paper .ornament-node").bounding_box()
        p3 = await pg.locator("#paper p[data-para-index='3']").bounding_box()
        await pg.mouse.move(dv["x"] + dv["width"] / 2, dv["y"] + dv["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(p3["x"] + 50, p3["y"] + 2, steps=10); await pg.wait_for_timeout(150); await pg.mouse.up(); await pg.wait_for_timeout(250)
        check("divider moved between paragraphs", await pg.evaluate("() => state.dividers[0].at") == 3)
        await pg.mouse.move(2, 2); await pg.evaluate("() => { selectedDivider = selectedHtml = null; activePara = -1; render(); }"); await pg.wait_for_timeout(200)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
