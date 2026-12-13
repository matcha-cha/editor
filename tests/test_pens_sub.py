"""형광펜·글자색 펜 저장 + 인물 보조 이름"""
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
        await pg.evaluate("() => { $('text').value = state.text = '민호 | “그냥.”\\n\\n짧은 대답이었다.'; detectSpeakers(); state.style.speakerMode = 'stack'; render(); choose('marks'); }")
        await pg.evaluate("""() => { const set = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }; set('markColor', '#33aa66'); set('markOpacity', '0.4'); set('markMode', 'wave'); set('textMarkColor', '#123456'); }""")
        st = await pg.evaluate("() => [state.style.penColor, state.style.penOpacity, state.style.penMode, state.style.penText]")
        check("pen choices go into the style", st == ["#33aa66", 0.4, "wave", "#123456"], st)
        await pg.evaluate("() => persist()"); await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate("() => choose('marks')")
        st = await pg.evaluate("() => [markColor, markOpacity, markMode, textMarkColor, $('markColor').value, $('markMode').value, $('textMarkColor').value]")
        check("pens survive reload (and show in the panel)", st == ["#33aa66", 0.4, "wave", "#123456", "#33aa66", "wave", "#123456"], st)
        check("pens are in presets (style)", await pg.evaluate("() => { const ps = validStyle(state.style); return [ps.penColor, ps.penMode] }") == ["#33aa66", "wave"])
        # 보조 이름
        await pg.evaluate("() => choose('characters')")
        cid = await pg.evaluate("() => state.style.characters.find(c => c.name === '민호').id")
        inp = pg.locator(f'#controls [data-char-sub="{cid}"]')
        await inp.fill("고등학생"); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => { const l = document.querySelector('#paper .speaker-label'), s = l.querySelector('.speaker-sub'); return [l.textContent, s && parseFloat(getComputedStyle(s).fontSize) < parseFloat(getComputedStyle(l).fontSize), state.style.characters.find(c => c.name === '민호').sub] }")
        check("sub-name shown small next to the name", st[0].startswith("민호") and "고등학생" in st[0] and st[1] and st[2] == "고등학생", st)
        await pg.evaluate("() => { state.style.speakerMode = 'script'; render(); }")
        st = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper .speaker-sub')).display")
        check("script style: sub-name under the name", st == "block", st)
        check("share link keeps the sub-name", await pg.evaluate("() => validStyle(state.style).characters.find(c => c.name === '민호').sub") == "고등학생")
        await pg.evaluate("() => { state.style.speakerMode = 'stack'; render(); }"); await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
