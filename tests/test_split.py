import asyncio, sys
from harness import *
from test_parity import SETUP
LONG = "\n\n".join(f"{i+1}번째 문단입니다. 오전에 수리한 천장 배관 덮개 철판이 다시 덜컹거렸다. 그는 고개를 들어 한참을 바라보다가 다시 장부로 눈을 돌렸다. 회색 구름층이 사령부 통신탑 꼭대기를 절반쯤 삼키고 있었다." for i in range(8))
async def main():
    serve(); ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 1080, "size": 22}, {"photos": True}])
        await pg.evaluate("""(t) => { state.text = t; $('text').value = t; state.dividers = []; state.style.ratio = 'custom'; state.style.canvasHeight = 1080;
            state.photos.forEach(x => { x.at = -1; x.width = 30; x.align = 'left'; });
            state.htmlBlocks = [{id:'h', at:-1, width: 50, html: '<div style="border:1px solid;padding:20px;height:420px">ARCH WINTER FESTIVAL</div>'}]; state.pageBreaks = []; render(); }""", LONG)
        over0 = await pg.evaluate("() => !$('overflowNote').hidden")
        await pg.click("#overflowSplit"); await pg.wait_for_timeout(300)
        res = await pg.evaluate("() => ({pages: pageRanges().length, over: pageRanges().map((_, i) => pageOverflows(i)), msg: $('catMessage').textContent})")
        print("before overflow:", over0, "after:", res)
        ok &= over0 and res["pages"] >= 2 and not any(res["over"])
        print("errors", [e for e in errors if "404" not in e])
        await b.close()
    print("OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
asyncio.run(main())
