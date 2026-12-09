"""대사 들여쓰기 · 대사 앞뒤 간격"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
TEXT = "그는 느릿하게 눈을 깜빡였다.\n\n홍예준 | “……하.”\n\n“그래서?”\n\n짧은 숨이 콧등으로 빠져나갔다."
GEO = "() => [...document.querySelectorAll('#paper p[data-para-index]')].map(p => { const r = p.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.bottom), p.classList.contains('is-dialogue')] })"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("(t) => { $('text').value = state.text = t; detectSpeakers(); state.style.speakerMode = 'stack'; render(); }", TEXT)
        gd = await pg.evaluate(GEO)
        check("new work: dialogue indented by default", gd[1][0] > gd[0][0] and gd[3][0] == gd[0][0] and await pg.evaluate("() => state.style.dialogueIndent") == 24, gd)
        await pg.evaluate("() => { state.style.dialogueIndent = 0; render(); }")
        g0 = await pg.evaluate(GEO)
        check("dialogue paragraphs detected", [x[3] for x in g0] == [False, True, True, False], g0)
        check("indent 0: same left edge", len({x[0] for x in g0}) == 1, g0)
        await pg.evaluate("() => choose('dialogue')")
        await pg.locator('#controls input[type=number][data-key="dialogueIndent"]').fill("24")
        await pg.locator('#controls input[type=number][data-key="dialogueIndent"]').press("Tab"); await pg.wait_for_timeout(150)
        g1 = await pg.evaluate(GEO)
        r = await pg.evaluate("() => +getComputedStyle($('paper')).transform.split(',')[0].replace('matrix(','') || 1")
        check("dialogue indented, narration not", g1[1][0] - g1[0][0] == round(24 * r) or abs((g1[1][0] - g1[0][0]) - 24 * r) <= 1 and g1[3][0] == g1[0][0], (g1, r))
        await pg.evaluate("() => { change('dialogueGap', 20); }"); await pg.wait_for_timeout(150)
        g2 = await pg.evaluate(GEO)
        gap = lambda g, i: g[i + 1][1] - g[i][2]
        check("extra space only where narration ↔ dialogue", gap(g2, 0) - gap(g1, 0) >= 15 * r and abs(gap(g2, 1) - gap(g1, 1)) <= 1 and gap(g2, 2) - gap(g1, 2) >= 15 * r, [gap(g1, i) for i in range(3)] + [gap(g2, i) for i in range(3)])
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.writing = 'vertical'; render(); }"); await pg.wait_for_timeout(150)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export (vertical)", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.writing = 'horizontal'; choose('dialogue'); }")
        await pg.click("#reset"); await pg.wait_for_timeout(150)
        check("tab reset → default indent, no gap", await pg.evaluate("() => [state.style.dialogueIndent, state.style.dialogueGap]") == [24, 0])
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
        # 예전에 저장한 작업(대사 들여쓰기가 생기기 전)은 모양이 그대로
        import json
        old = {"text": "홍예준 | “……하.”", "style": {"size": 20, "font": "serif"}}
        b, pg, errors = await open_page(p, width=1200, height=900, storage={"excerpt-workspace-v1": json.dumps(old, ensure_ascii=False)})
        check("older saved work keeps no dialogue indent", await pg.evaluate("() => [state.style.dialogueIndent, state.style.size]") == [0, 20])
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
