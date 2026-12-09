import asyncio, sys
from harness import *
from test_parity import SETUP
async def main():
    serve(); ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "size": 30, "line": 2.2, "spacing": 1, "columns": 2, "background": "#202b3b", "color": "#ffffff", "title": "제목"}, {"photos": True, "marks": True}])
        await pg.click('#nav [data-tab="theme"]'); await pg.click('[data-full-theme="Default"]')
        st = await pg.evaluate("() => { const s = state.style; return [s.font, s.size, s.line, s.spacing, s.columns, s.background, s.title]; }")
        print("default theme", st); ok &= st == ["Pretendard, sans-serif", 30, 2.2, 1, 1, "#202b3b", "제목"]  # 조판은 색을 건드리지 않음
        await pg.evaluate("() => { state.style.size = 33; state.style.columns = 2; render(); commit(); }")
        pg.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.click("#resetAll"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.style.size, state.style.columns, state.style.font, state.text.length > 10, state.photos.length, state.marks.length]")
        print("reset all", st); ok &= st == [22, 1, "serif", True, 2, 0]
        await pg.click("#undo"); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [state.style.size, state.style.columns]")
        print("undo", st); ok &= st == [33, 2]
        await pg.locator("header .actions").screenshot(path="out/header_actions.png")
        print([e for e in errors if "404" not in e]); ok &= not [e for e in errors if "404" not in e]
        await b.close()
    print("OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
asyncio.run(main())
