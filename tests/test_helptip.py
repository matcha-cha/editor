"""도움말 ! 말풍선: 화면 위에 뜨고, 올려도 주변 칸이 움직이지 않는지 / 영어·일본어 글꼴 목록 묶음"""
import asyncio, sys, io
from harness import *
from test_parity import SETUP
from PIL import Image, ImageChops
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 640}, {}])
        await pg.evaluate("() => choose('type')"); await pg.wait_for_timeout(200)
        h = pg.locator("#controls .group > h3 .help").first
        await h.scroll_into_view_if_needed(); await pg.mouse.move(5, 5); await pg.wait_for_timeout(150)
        bb = await h.bounding_box()
        clip = {"x": 1010, "y": bb["y"] - 140, "width": 420, "height": 130}
        before = Image.open(io.BytesIO(await pg.screenshot(clip=clip)))
        await h.hover(); await pg.wait_for_timeout(200)
        tip = await pg.evaluate("() => { const t = $('helpTip'); return t && !t.hidden ? [t.textContent.slice(0, 10), getComputedStyle(t).position] : null }")
        check("tooltip shows on hover", tip and tip[1] == "fixed", tip)
        after = Image.open(io.BytesIO(await pg.screenshot(clip=clip)))
        d = ImageChops.difference(before.convert("RGB"), after.convert("RGB")).getbbox()
        check("nothing above moves while hovering", d is None, d)
        await pg.mouse.move(5, 5); await pg.wait_for_timeout(100)
        check("tooltip hides", await pg.evaluate("() => $('helpTip').hidden"))
        await pg.click("[data-font-tab='en']"); await pg.wait_for_timeout(100)
        groups = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=font] optgroup')].map(g => g.label)")
        names = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=font] option')].map(o => o.value)")
        check("english fonts grouped, no Cinzel", len(groups) >= 3 and "Cinzel" not in names and "EB Garamond" in names, groups)
        await pg.evaluate("() => { state.style.fontEn = 'Cinzel'; panel(); }")
        names = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=font] option')].map(o => o.value)")
        check("old Cinzel choice still shown", "Cinzel" in names)
        await pg.click("#controls select[data-key='font']"); await pg.wait_for_timeout(150)
        hdr = await pg.evaluate("() => [...document.querySelectorAll('.custom-select-group')].map(x => x.textContent)")
        check("custom menu shows group headers", len(hdr) >= 3, hdr)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
