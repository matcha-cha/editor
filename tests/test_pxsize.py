"""대사·이름 크기도 본문과 같은 px — 같은 숫자면 같은 크기, 예전 pt 작업은 보이는 크기 그대로"""
import asyncio, sys, json
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
SZ = "() => { const d = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('그냥')); const n = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('대답')); const l = document.querySelector('#paper .speaker-label'); return [getComputedStyle(n).fontSize, getComputedStyle(d).fontSize, getComputedStyle(l).fontSize] }"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { $('text').value = state.text = '짧은 대답이었다.\\n\\n민호 | “그냥.”'; detectSpeakers(); state.style.speakerMode = 'stack'; state.style.size = 22; render(); choose('dialogue'); }")
        st = await pg.evaluate(SZ)
        check("default: dialogue and name follow body size", st == ["22px", "22px", "22px"], st)
        shown = await pg.evaluate("() => [document.querySelector('#controls input[type=number][data-key=dialoguePx]').value, document.querySelector('#controls input[type=number][data-key=speakerPx]').value]")
        check("panel shows the same number as body", shown == ["22", "22"], shown)
        await pg.locator('#controls input[type=number][data-key="dialoguePx"]').fill("22")
        await pg.locator('#controls input[type=number][data-key="dialoguePx"]').press("Tab")
        await pg.evaluate("() => { change('speakerPx', 22); }"); await pg.wait_for_timeout(150)
        st = await pg.evaluate(SZ)
        check("same number = same size (22 = 22)", st == ["22px", "22px", "22px"], st)
        await pg.evaluate("() => { change('dialoguePx', 30); }"); await pg.wait_for_timeout(100)
        check("dialogue 30 → 30px", (await pg.evaluate(SZ))[1] == "30px")
        check("labels have no (pt)", await pg.evaluate("() => !$('controls').innerText.includes('(pt)')"))
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
        # 예전 작업: 대사 22pt → 29.33px (보이는 크기 그대로)
        old = {"text": "짧은 대답이었다.\n\n민호 | “그냥.”", "style": {"size": 22, "dialoguePt": 22, "speakerPt": 15, "speakerMode": "stack"}}
        b, pg, errors = await open_page(p, width=1400, height=900, storage={"excerpt-workspace-v1": json.dumps(old, ensure_ascii=False)})
        await pg.evaluate("() => { detectSpeakers(); render(); }")
        st = await pg.evaluate("() => [state.style.dialoguePx, state.style.speakerPx, 'dialoguePt' in state.style]")
        check("old pt work converted to px", st == [29.33, 20, False], st)
        st = await pg.evaluate(SZ)
        check("old work looks the same", st[1] == "29.33px" and st[2] == "20px", st)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
