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
        ST = "() => [state.dividers[0].at, !!state.dividers[0].tail, currentPage, document.querySelectorAll('#paper .ornament-node').length, document.querySelector('#paper .ornament-node')?.previousElementSibling?.dataset.paraIndex ?? null]"
        st = await pg.evaluate(ST)
        check("added at the bottom of page 1 (after its last paragraph)", st == [3, True, 0, 1, "2"], st)
        did = await pg.evaluate("() => state.dividers[0].id")
        mv = lambda d: pg.evaluate(f"() => {{ moveObject('divider', '{did}', {d}); }}")
        await mv(-1); await pg.wait_for_timeout(80)
        check("up: before page 1's last paragraph", await pg.evaluate(ST) == [2, False, 0, 1, "1"])
        await mv(1); await pg.wait_for_timeout(80)
        check("down: back to the bottom of page 1 (stays on page 1)", await pg.evaluate(ST) == [3, True, 0, 1, "2"])
        await mv(1); await pg.wait_for_timeout(80)
        st = await pg.evaluate(ST)
        check("down again: top of page 2, preview follows", st[:4] == [3, False, 1, 1] and st[4] is None, st)
        await mv(-1); await pg.wait_for_timeout(80)
        check("up: bottom of page 1 again", await pg.evaluate(ST) == [3, True, 0, 1, "2"])
        # 가운데 장에서 추가 → 그 장에
        await pg.evaluate("() => { currentPage = 1; activePara = -1; render(); }")
        await pg.click("#addDivider"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.dividers.at(-1).at, !!state.dividers.at(-1).tail, currentPage]")
        check("added at the bottom of the page being viewed (page 2)", st == [6, True, 1], st)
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
        check("HTML block added on the viewed page", await pg.evaluate("() => [state.htmlBlocks.at(-1).at, state.htmlBlocks.at(-1).tail, document.querySelectorAll('#paper .html-block').length]") == [6, True, 1])
        await pg.evaluate("() => { selectedHtml = null; selectedDivider = null; activePara = -1; render(); }")
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export (page with bottom slot)", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
