"""라이트/다크 전환은 되돌리기(↶, Ctrl+Z) 기록에 들어가지 않는다"""
import asyncio, sys
from harness import *
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.wait_for_timeout(300)
        await pg.evaluate("() => { change('size', 21); commit(); }"); await pg.wait_for_timeout(100)
        dark0 = await pg.evaluate("() => document.body.classList.contains('dark')")
        await pg.click("#theme"); await pg.wait_for_timeout(100)
        check("theme toggled", await pg.evaluate("() => document.body.classList.contains('dark')") != dark0)
        await pg.evaluate("() => document.activeElement?.blur()")
        await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [document.body.classList.contains('dark'), state.dark, state.style.size]")
        check("undo skips theme, undoes size", st[0] != dark0 and st[1] != dark0 and st[2] != 21, st)
        await pg.keyboard.press("Control+Shift+z"); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [document.body.classList.contains('dark'), state.style.size]")
        check("redo keeps theme", st[0] != dark0 and st[1] == 21, st)
        await pg.click("#theme"); await pg.wait_for_timeout(100)
        check("toggle adds no history", await pg.evaluate("() => [document.body.classList.contains('dark') === " + ("true" if dark0 else "false") + ", future.length]") == [True, 0])
        await pg.reload(); await pg.wait_for_timeout(500)
        check("theme persists after reload", await pg.evaluate("() => document.body.classList.contains('dark')") == dark0)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
