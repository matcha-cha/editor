"""'새 장'을 누르면 그 문단이 있는 새 장으로 넘어가 보여 준다 / '장 합치기'는 합친 장으로"""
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
        await pg.evaluate("() => { $('text').value = state.text = '첫째 문단.\\n\\n둘째 문단.\\n\\n셋째 문단.\\n\\n넷째 문단.'; state.pageBreaks = []; currentPage = 0; render(); }")
        await pg.locator('#paper p[data-para-index="2"]').click(); await pg.wait_for_timeout(150)
        await pg.evaluate("() => [...document.querySelectorAll('#paper p[data-para-index=\"2\"] .para-tools button')].find(b => b.textContent === '새 장').click()"); await pg.wait_for_timeout(250)
        st = await pg.evaluate("() => [currentPage, $('pageStatus').textContent, [...document.querySelectorAll('#paper p[data-para-index]')].map(p => +p.dataset.paraIndex)]")
        check("new page is shown, starting with that paragraph", st[0] == 1 and st[1].startswith("2") and st[2][0] == 2, st)
        await pg.locator('#paper p[data-para-index="2"]').click(); await pg.wait_for_timeout(150)
        await pg.evaluate("() => [...document.querySelectorAll('#paper p[data-para-index=\"2\"] .para-tools button')].find(b => b.textContent === '장 합치기').click()"); await pg.wait_for_timeout(250)
        st = await pg.evaluate("() => [currentPage, $('pageStatus').textContent, [...document.querySelectorAll('#paper p[data-para-index]')].map(p => +p.dataset.paraIndex)]")
        check("merge shows the merged page", st[0] == 0 and st[1] == "1 / 1" and 2 in st[2], st)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
