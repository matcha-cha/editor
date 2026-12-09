"""Quote Card: 정해진 캔버스에서 글이 넘치면 글자를 줄여 한 장에 맞춘다 (미리보기 = 저장 이미지)"""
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
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => choose('theme')")
        await pg.click('[data-full-theme="Quote"]'); await pg.wait_for_timeout(400)
        await pg.evaluate("() => { state.style.width = 560; render(); }"); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => ({fit: $('paper').dataset.autoFit, over: !$('overflowNote').hidden, auto: state.style.autoFit})")
        check("quote card shrinks long text to fit", st["auto"] and st["fit"] and 40 <= int(st["fit"]) < 100 and not st["over"], st)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        prev.save("out/autofit_prev.png")
        check("auto-fit preview = export", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.autoFit = false; render(); }"); await pg.wait_for_timeout(300)
        check("turning it off shows overflow again", await pg.evaluate("() => !$('overflowNote').hidden && !$('paper').dataset.autoFit"))
        await pg.evaluate("() => { state.text = '짧은 한 줄.'; $('text').value = state.text; state.style.autoFit = true; render(); }"); await pg.wait_for_timeout(300)
        check("short text keeps full size", await pg.evaluate("() => !$('paper').dataset.autoFit"))
        await pg.click('[data-full-theme="Literary"]'); await pg.wait_for_timeout(200)
        check("other layouts turn auto-fit off", await pg.evaluate("() => state.style.autoFit === false"))
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
