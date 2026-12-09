import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        # 처음 방문: 사용법 창 + 빈 화면 안내
        b, pg, errors = await open_page(p, width=1440, height=900, first_run=True)
        await pg.wait_for_timeout(600)
        check("first run shows help", await pg.evaluate("() => !!document.querySelector('#helpDialog[open]')"))
        await pg.screenshot(path="out/guide_help.png")
        await pg.click("#helpClose"); await pg.wait_for_timeout(200)
        check("help closes + remembered", await pg.evaluate("() => !document.querySelector('#helpDialog[open]') && localStorage.getItem('excerpt-guide-v1')==='seen'"))
        check("empty state visible", await pg.is_visible("#emptyState"))
        await pg.screenshot(path="out/guide_empty.png")
        await pg.click("#emptySample")
        await pg.wait_for_timeout(200)
        check("sample inserted", await pg.evaluate("() => state.text.length > 20 && $('text').value === state.text"))
        check("empty state hidden", not await pg.is_visible("#emptyState"))
        await pg.reload(); await pg.wait_for_timeout(700)
        check("no help on second visit", await pg.evaluate("() => !document.querySelector('#helpDialog[open]')"))
        await b.close()
        # 이미 쓰던 사람: 사용법 창 안 뜸
        b, pg, errors = await open_page(p, width=1440, height=900, first_run=True, storage={"excerpt-workspace-v1": '{"text":"안녕\\n\\n둘째"}'})
        await pg.wait_for_timeout(600)
        check("existing user: no help popup", await pg.evaluate("() => !document.querySelector('#helpDialog[open]')"))
        await b.close()

        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 640}, {}])
        hint = await pg.locator("#panelTitle .help").get_attribute("data-help")
        check("panel hint moved to title help", len(hint or "") > 5, hint)
        cases = [("행간", "type", "font"), ("형광펜", "type", "marks"), ("세로쓰기", "paragraph", None), ("출처", "design", "text"), ("줄간격", "type", "font"), ("워터마크", "design", "decor"), ("구분선", "insert", "divider"), ("화자", "people", None)]
        for q, t, k in cases:
            await pg.fill("#settingSearch", q); await pg.wait_for_timeout(80)
            first = await pg.evaluate("() => searchHits.slice(0,3).map(e=>e.t+':'+(e.k||'')+':'+e.text)")
            await pg.press("#settingSearch", "Enter"); await pg.wait_for_timeout(250)
            where = await pg.evaluate("() => currentWhere()")
            flashed = await pg.evaluate("() => !!document.querySelector('.found-flash')")
            check(f"search '{q}' -> {where}", where == (t + ":" + k if k else t) and flashed, first)
            if q == "행간": await pg.screenshot(path="out/guide_search.png")
        await pg.fill("#settingSearch", "형광"); await pg.wait_for_timeout(80)
        await pg.screenshot(path="out/guide_results.png", clip={"x": 1060, "y": 60, "width": 380, "height": 460})
        await pg.fill("#settingSearch", "없는설정아무거나"); await pg.wait_for_timeout(80)
        check("no-result message", "맞는 설정이 없어요" in await pg.text_content("#searchResults"))
        await pg.press("#settingSearch", "Escape")
        check("escape closes", await pg.evaluate("() => $('searchResults').hidden"))
        # Ctrl+Z 되돌리기 (입력 칸 밖)
        before = await pg.evaluate("() => state.style.size")
        await pg.evaluate("() => { state.style.size = 30; render(); commit(); }"); await pg.wait_for_timeout(700)
        await pg.click("#paperFrame", position={"x": 5, "y": 5}); await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(200)
        after = await pg.evaluate("() => state.style.size")
        check("ctrl+z undo", after == before, (before, after))
        check("state tabs restored after index", await pg.evaluate("() => { buildSearchIndex(); return currentWhere(); }") == await pg.evaluate("() => currentWhere()"))
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
        # 모바일
        b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
        await pg.screenshot(path="out/guide_mobile_empty.png")
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        await pg.click(".mobiletabs [data-tab='paragraph']"); await pg.wait_for_timeout(200)
        await pg.fill("#settingSearch", "글꼴"); await pg.wait_for_timeout(80)
        await pg.screenshot(path="out/guide_mobile.png", full_page=False)
        await pg.press("#settingSearch", "Enter"); await pg.wait_for_timeout(400)
        check("mobile search navigates", await pg.evaluate("() => currentWhere()") == "type:font")
        hdr = await pg.evaluate("() => { const h=document.querySelector('header'); return h.scrollWidth <= h.clientWidth + 1 }")
        check("mobile header fits", hdr)
        errs = [e for e in errors if "404" not in e]
        check("mobile no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
