"""본문 굵기 선택 (글꼴에 있는 굵기만) + 부분 굵게 유지 + 예전 '굵게' 호환"""
import asyncio, sys, json
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": '"Gowun Batang", serif', "width": 560}, {}])
        await pg.evaluate("() => { $('text').value = state.text = '그는 느릿하게 눈을 깜빡였다.\\n\\n짧은 대답이었다.'; render(); choose('type'); }")
        opts = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=weight] option')].map(o => o.value)")
        check("weights offered = what Gowun Batang has", opts == ["400", "700"], opts)
        await pg.select_option('#controls select[data-key="weight"]', "700"); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [state.style.weight, state.style.bold, getComputedStyle($('paper')).fontWeight, document.querySelector('#controls select[data-key=weight]').closest('.field').classList.contains('is-changed')]")
        check("whole body text weight changes", st[:3] == [700, False, "700"] and st[3], st)
        await pg.evaluate("() => { change('font', 'Pretendard, sans-serif'); panel(); }"); await pg.wait_for_timeout(200)
        opts = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=weight] option')].map(o => o.value)")
        check("list follows the font (Pretendard 100–900)", opts == [str(w) for w in range(100, 1000, 100)], opts)
        # 부분 굵게는 그대로, 본문보다 더 굵게
        await pg.evaluate("() => { state.style.weight = 400; state.marks = [{kind: 'bold', start: 0, end: 2}]; render(); }")
        w = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper span[data-offset=\"0\"]')).fontWeight")
        check("partial bold still works (400 → 700)", w == "700", w)
        await pg.evaluate("() => { state.style.weight = 700; render(); }")
        w = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper span[data-offset=\"0\"]')).fontWeight")
        check("partial bold stands out on bold body (700 → 900)", w == "900", w)
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        f = pg.locator("#controls .field:has(select[data-key=weight])")
        await f.hover(); await f.locator(".row-reset").click(); await pg.wait_for_timeout(150)
        check("↺ back to regular", await pg.evaluate("() => [state.style.weight, getComputedStyle($('paper')).fontWeight]") == [400, "400"])
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
        # 예전에 '굵게'를 켜 둔 작업 → 굵게(700)로 보이고 고르기에도 700
        old = {"text": "예전 작업", "style": {"bold": True, "font": "Pretendard, sans-serif"}}
        b, pg, errors = await open_page(p, width=1400, height=900, storage={"excerpt-workspace-v1": json.dumps(old, ensure_ascii=False)})
        await pg.evaluate("() => choose('type')")
        st = await pg.evaluate("() => [getComputedStyle($('paper')).fontWeight, document.querySelector('#controls select[data-key=weight]').value]")
        check("old 'bold on' work shows as 700", st == ["700", "700"], st)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
