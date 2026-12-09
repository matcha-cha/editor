"""보조 글자색: 드래그 → 팝업 '보조색'으로 칠하기, 다시 누르면 지우기, 색 바꾸면 함께 바뀜"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
COL = "() => getComputedStyle([...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('대답'))).color"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { $('text').value = state.text = '짧은 대답이었다. 그리고 괄호(속마음)도 있다.'; render(); }")
        base = await pg.evaluate(COL)
        # '대답' 두 글자를 드래그해서 고르기
        await pg.evaluate("""() => { const sp = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('대답')); const n = sp.firstChild, i = n.nodeValue.indexOf('대답'); const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 2); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }""")
        await pg.wait_for_timeout(150)
        btn = pg.locator('#selectionPopup [data-quick="accent"]')
        check("popup has accent button", await btn.is_visible())
        await btn.click(); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [state.marks.filter(m => m.kind === 'accent').map(m => [m.start, m.end]), state.style.accentColor]")
        check("accent mark added on the selection", st[0] == [[3, 5]], st)
        c1 = await pg.evaluate(COL)
        check("painted in accent colour (not paren colour)", c1 == "rgb(181, 84, 58)" and c1 != base, (base, c1))
        # 색을 바꾸면 칠한 곳도 함께
        await pg.evaluate("() => { change('accentColor', '#2255aa'); }"); await pg.wait_for_timeout(100)
        check("changing the accent colour updates painted text", await pg.evaluate(COL) == "rgb(34, 85, 170)")
        # 다시 고르고 누르면 지움
        await pg.evaluate("""() => { const sp = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('대답')); const n = sp.firstChild; const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, n.nodeValue.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }""")
        await pg.wait_for_timeout(150)
        await btn.click(); await pg.wait_for_timeout(150)
        check("press again → removed", await pg.evaluate("() => state.marks.filter(m => m.kind === 'accent').length") == 0)
        await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(150)
        check("undo brings it back", await pg.evaluate("() => state.marks.filter(m => m.kind === 'accent').length") == 1)
        # 패널: 보조 글자색 칸 + 부분 서식 버튼
        await pg.evaluate("() => choose('type')")
        check("accent colour setting in Text tab", await pg.locator('#controls input[type=color][data-key="accentColor"]').count() == 1)
        await pg.evaluate("() => choose('marks')")
        check("accent button in inline styles", await pg.locator('#controls [data-mark="accent"]').count() == 1)
        # 테마를 바꾸면 보조색도 어울리게
        await pg.evaluate("() => { applyColorTheme(COLOR_THEMES.find(t => t.name === 'Lavender')); render(); }")
        check("colour theme sets an accent colour", await pg.evaluate("() => state.style.accentColor") == "#a8406f")
        await pg.evaluate("() => choose('type')"); await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
