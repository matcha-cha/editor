import asyncio, sys
from harness import *
from test_parity import SETUP
from test_more import select_text
async def main():
    serve(); ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        await pg.click('#nav [data-tab="type"]'); await pg.click('[data-sub-tab="type:marks"]')
        st0 = await pg.evaluate("() => state.text.indexOf('느릿하게')")
        await select_text(pg, st0, st0 + 8)
        # 선택 팝업의 '형광펜'으로 칠한 뒤 (선택 풀림) 모양 변경 → 바로 반영
        await pg.click('#selectionPopup [data-quick="highlight"]'); await pg.wait_for_timeout(150)
        await pg.select_option("#markMode", "wave"); await pg.wait_for_timeout(150)
        m = await pg.evaluate("() => state.marks.filter(m => m.kind === 'highlight').map(m => m.mode)")
        print("after quick apply + change", m); ok &= m == ["wave"]
        # 다른 곳(형광펜 없는 문단)을 누른 뒤엔 바뀌지 않음
        await pg.click("#paper p[data-para-index='0']"); await pg.wait_for_timeout(100)
        await pg.select_option("#markMode", "round"); await pg.wait_for_timeout(150)
        m = await pg.evaluate("() => state.marks.filter(m => m.kind === 'highlight').map(m => m.mode)")
        print("after clicking elsewhere", m); ok &= m == ["wave"]
        # 칠한 글자를 누르면 그 형광펜 선택 → 바꾸면 반영, 패널도 맞춰짐
        await pg.click('#paper .highlight-wave'); await pg.wait_for_timeout(150)
        ctl = await pg.evaluate("() => $('markMode').value")
        await pg.select_option("#markMode", "hand"); await pg.wait_for_timeout(150)
        m = await pg.evaluate("() => state.marks.filter(m => m.kind === 'highlight').map(m => m.mode)")
        print("after clicking highlight", ctl, m); ok &= ctl == "wave" and m == ["hand"]
        print([e for e in errors if "404" not in e]); ok &= not [e for e in errors if "404" not in e]
        await b.close()
    print("OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
if __name__ == "__main__":
    asyncio.run(main())
