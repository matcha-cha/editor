"""검토 때 고친 것: HTML 블록 거르기, 타자 되돌리기 묶음"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        dialogs = []
        pg.on("dialog", lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.dismiss())))
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        bad = '<b>굵게</b><img src="x" onerror="alert(1)"><a href="javascript:alert(2)">링크</a><svg><a><animate attributeName="href" values="javascript:alert(3)"/><text y="20">svg</text></a></svg><iframe srcdoc="<script>alert(4)</script>"></iframe><math><mi xlink:href="javascript:alert(5)">m</mi></math>'
        await pg.evaluate("(h) => { state.htmlBlocks = [{id: 'h1', at: 1, html: h}]; render(); }", bad)
        await pg.wait_for_timeout(400)
        info = await pg.evaluate("""() => { const b = document.querySelector('#paper .html-block'); return {
          bold: !!b.querySelector('b'), onerror: !!b.querySelector('[onerror]'), jsHref: [...b.querySelectorAll('[href],[xlink\\\\:href]')].some(a => /javascript/i.test(a.getAttribute('href') || a.getAttribute('xlink:href') || '')),
          animate: !!b.querySelector('animate'), iframe: !!b.querySelector('iframe') } }""")
        check("html block keeps safe markup, drops dangerous parts", info == {"bold": True, "onerror": False, "jsHref": False, "animate": False, "iframe": False}, info)
        await pg.click("#paper .html-block a", force=True); await pg.wait_for_timeout(300)
        check("no script ran", not dialogs, dialogs)
        # 타자 되돌리기: 이어서 친 글자는 한 칸
        await pg.evaluate("() => { history.length = 0; }")
        await pg.click("#text"); await pg.keyboard.press("Control+End")
        await pg.keyboard.type("가나다라마", delay=60)
        n = await pg.evaluate("() => history.length")
        check("continuous typing is one undo step", n == 1, n)
        await pg.wait_for_timeout(1200)
        await pg.keyboard.type("바", delay=10)
        n2 = await pg.evaluate("() => history.length")
        check("typing after a pause starts a new undo step", n2 == 2, n2)
        await pg.click("#undo"); await pg.wait_for_timeout(150)
        t = await pg.evaluate("() => state.text.slice(-5)")
        check("undo removes the last burst", t.endswith("가나다라마"), t)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
