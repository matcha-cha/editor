"""대사 디자인 추가 2종(이름표, 대본): 그려지는지, 미리보기 = 저장 이미지"""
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
        for mode in ["tag", "script"]:
            await pg.evaluate(f"() => {{ state.style.speakerMode = '{mode}'; render(); }}"); await pg.wait_for_timeout(300)
            info = await pg.evaluate("""() => { const l = document.querySelector('#paper .speaker-label'); const p = l.closest('p'); const r = l.getBoundingClientRect(), pr = p.getBoundingClientRect();
              return {cls: l.className, bg: getComputedStyle(l).backgroundColor, color: getComputedStyle(l).color, left: Math.round(r.left - pr.left), pad: getComputedStyle(p).paddingLeft, script: p.classList.contains('dialogue-script')} }""")
            if mode == "tag":
                check("tag: filled name label", "tag" in info["cls"] and info["bg"] not in ("rgba(0, 0, 0, 0)", "transparent"), info)
            else:
                check("script: name in left column", info["script"] and info["left"] == 0 and float(info["pad"][:-2]) > 40, info)
            await pg.locator("#paper").screenshot(path=f"out/dialogue_{mode}.png")
            prev = await preview_png(pg); exp, _ = await export_png(pg)
            same, frac, _ = diff(prev, exp)
            check(f"{mode}: preview = export", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.writing = 'vertical'; render(); }"); await pg.wait_for_timeout(300)
        check("script in vertical falls back to stack", await pg.evaluate("() => !document.querySelector('#paper p.dialogue-script') && !!document.querySelector('#paper .speaker-label.block')"))
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
