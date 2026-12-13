"""제목 디자인 견본 고르기 + 미리보기=저장"""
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
        await pg.evaluate("() => { state.style.title = '여름의 끝에서'; render(); choose('design'); document.querySelector('[data-design-tab=text]').click(); }")
        n = await pg.locator('.title-modes [data-title-mode]').count()
        check("14 title styles offered", n == 14, n)
        # 예전 스타일은 예전 그대로
        old = await pg.evaluate("""() => ['line','label','chapter','novel'].map(m => { const h = titleElement(state.style, 'A', m); return [h.style.borderBottom, h.style.border, h.textContent, h.style.textAlign] })""")
        check("old styles unchanged", old[0][0].startswith("1px solid") and old[1][1].startswith("1px solid") and old[2][2] == "CHAPTER / A" and old[3][3] == "center", old)
        for mode in ["flank", "band", "marker", "bar", "rules"]:
            await pg.locator(f'.title-modes [data-title-mode="{mode}"]').click()
            await pg.wait_for_timeout(120)
            ok = await pg.evaluate(f"() => state.style.titleMode === '{mode}' && document.querySelector('.title-modes [data-title-mode={mode}]').classList.contains('active')")
            await pg.mouse.move(2, 2)
            prev = await preview_png(pg); exp, _ = await export_png(pg)
            same, frac, _ = diff(prev, exp)
            check(f"{mode}: chosen, preview = export", ok and same and frac is not None and frac < 0.01, frac)
        await pg.reload(); await pg.wait_for_timeout(400)
        check("choice saved", await pg.evaluate("() => state.style.titleMode") == "rules")
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
