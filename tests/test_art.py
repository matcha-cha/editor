import asyncio, sys
from harness import *
from test_parity import SETUP
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))
LONG = "\n\n".join(f"{i+1}번째 문단입니다. 오전에 수리한 천장 배관 덮개 철판이 다시 덜컹거렸다. 그는 고개를 들어 한참을 바라보다가 다시 장부로 눈을 돌렸다." for i in range(10))
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 640}, {"photos": True}])
        await pg.evaluate("(t) => { state.text = t; $('text').value = t; state.dividers = []; render(); }", LONG)
        before = await pg.evaluate("() => { const b = document.querySelector('#paper .typeset-body'); return b.offsetWidth; }")
        await pg.click('#paper .photo-node[data-photo-id="p2"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-photo-art="left"]'); await pg.wait_for_timeout(300)
        after = await pg.evaluate("() => { const p = $('paper'), b = p.querySelector('.typeset-body'), im = p.querySelector('.page-bg img').getBoundingClientRect(), k = p.getBoundingClientRect().width / p.offsetWidth; return {body: [b.offsetWidth, p.offsetHeight], w: p.offsetWidth, img: [Math.round(im.width / k), Math.round(im.height / k)], ratio: state.style.ratio, note: $('overflowNote').hidden}; }")
        check("text column width unchanged", after["body"][0] == before, (before, after))
        check("photo keeps its own ratio (1.5), not cropped", abs(after["img"][0] / after["img"][1] - 1.5) < 0.03, after["img"])
        check("canvas widened by the photo, no forced ratio, no overflow", after["w"] == 640 + after["img"][0] and after["ratio"] == "auto" and after["note"], after)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        cmp = exp if abs(prev.size[0] - exp.size[0]) <= 1 else exp.resize(prev.size, Image.LANCZOS)
        same, frac, _ = diff(prev, cmp); exp.save("out/art_auto_export.png")
        check("auto illustration: preview = export", same and frac < 0.03, (prev.size, exp.size, frac))
        # 짧은 글: 사진이 글 높이를 꽉 채우고 비율 유지
        await pg.evaluate("() => { state.text = state.text.split(/\\n\\n/).slice(0, 2).join('\\n\\n'); $('text').value = state.text; render(); }")
        st = await pg.evaluate("() => { const p = $('paper'), im = p.querySelector('.page-bg img'); return [im.offsetWidth, im.offsetHeight, p.offsetHeight, p.offsetWidth]; }")
        check("short text: photo spans full page height at its ratio", st[1] == st[2] and abs(st[0] / st[1] - 1.5) < 0.03 and st[3] == 640 + st[0], st)
        await pg.locator('#previewarea').screenshot(path='out/art_short.png')
        # 위쪽 띠 자동
        await pg.evaluate("() => { state.style.bgArea = 'top'; render(); }")
        st = await pg.evaluate("() => { const p = $('paper'), im = p.querySelector('.page-bg img'); return [p.offsetWidth, Math.round(im.offsetHeight), p.querySelector('.typeset-body').offsetWidth]; }")
        check("top band: photo full width at its ratio, text width same", st[0] == 640 and abs(st[1] - 640 / 1.5) <= 1 and st[2] == before, st)
        # 직접 조절은 예전처럼
        await pg.evaluate("() => { state.style.bgArea = 'left'; state.style.bgSizeMode = 'manual'; state.style.bgSize = 40; render(); }")
        st = await pg.evaluate("() => $('paper').offsetWidth")
        check("manual mode keeps canvas width", st == 640, st)
        # 넘침 안내 칩
        await pg.evaluate("(t) => { state.text = t; $('text').value = t; state.style.bgImage = ''; state.style.ratio = '1:1'; render(); }", LONG)
        await pg.locator(".page-nav").screenshot(path="out/overflow_chip.png")
        check("overflow chip visible", await pg.evaluate("() => !$('overflowNote').hidden"))
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
asyncio.run(main())
