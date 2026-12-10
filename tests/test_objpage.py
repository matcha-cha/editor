"""여러 장일 때: 구분선·HTML·사진은 지금 보는 장에 추가, ↑↓로 장을 넘으면 따라가서 보여 줌"""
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
        await pg.evaluate("() => { $('text').value = state.text = Array.from({length: 9}, (_, i) => (i + 1) + '번째 문단.').join('\\n\\n'); state.pageBreaks = [3, 6]; state.dividers = []; currentPage = 0; activePara = -1; render(); choose('divider'); }")
        await pg.click("#addDivider"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.dividers[0].at, currentPage, document.querySelectorAll('#paper .ornament-node').length]")
        check("added on page 1 (visible)", st == [2, 0, 1], st)
        # ↓ 두 번: 다음 장으로 넘어가면 따라간다
        did = await pg.evaluate("() => state.dividers[0].id")
        await pg.evaluate(f"() => {{ moveObject('divider', '{did}', 1); }}"); await pg.wait_for_timeout(100)
        st = await pg.evaluate("() => [state.dividers[0].at, currentPage, document.querySelectorAll('#paper .ornament-node').length]")
        check("moving down across the page break follows to page 2", st == [3, 1, 1], st)
        await pg.evaluate(f"() => {{ moveObject('divider', '{did}', -1); }}"); await pg.wait_for_timeout(100)
        st = await pg.evaluate("() => [state.dividers[0].at, currentPage, document.querySelectorAll('#paper .ornament-node').length]")
        check("moving up comes back to page 1", st == [2, 0, 1], st)
        # 가운데 장에서 추가 → 그 장에
        await pg.evaluate("() => { currentPage = 1; activePara = -1; render(); }")
        await pg.click("#addDivider"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.dividers.at(-1).at, currentPage]")
        check("added on the page being viewed (page 2)", st == [5, 1], st)
        # 마지막 장: 맨 아래
        await pg.evaluate("() => { currentPage = 2; activePara = -1; render(); }")
        await pg.click("#addDivider"); await pg.wait_for_timeout(200)
        check("last page: at the end", await pg.evaluate("() => state.dividers.at(-1).at") == -1)
        # 고른 문단이 있으면 그 앞
        await pg.evaluate("() => { currentPage = 0; activePara = 1; render(); }")
        await pg.click("#addDivider"); await pg.wait_for_timeout(200)
        check("selected paragraph wins", await pg.evaluate("() => state.dividers.at(-1).at") == 1)
        # HTML 블록도 같은 규칙
        await pg.evaluate("() => { currentPage = 1; activePara = -1; render(); choose('html'); }")
        await pg.click("#addHtml"); await pg.wait_for_timeout(200)
        check("HTML block added on the viewed page", await pg.evaluate("() => state.htmlBlocks.at(-1).at") == 5)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
