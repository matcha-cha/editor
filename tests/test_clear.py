"""블러를 여러 번 겹쳐 칠한 뒤 '서식 해제'로 모두 지워지는지, 선택 팝업의 서식 해제 버튼"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
SELECT = """([a, b]) => { const spans = [...document.querySelectorAll('#paper [data-offset]')];
  const find = (o) => { for (const s of spans) { const st = +s.dataset.offset, n = s.textContent.length; if (o >= st && o <= st + n) return [s.firstChild, o - st]; } };
  const [n1, o1] = find(a), [n2, o2] = find(b); const r = document.createRange(); r.setStart(n1, o1); r.setEnd(n2, o2);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.dispatchEvent(new Event('selectionchange')); }"""
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        # 겹치게 세 번 블러 + 형광펜
        for a, z in [(30, 40), (35, 50), (28, 45)]:
            await pg.evaluate(SELECT, [a, z]); await pg.wait_for_timeout(80)
            await pg.click("#selectionPopup [data-quick='blur']"); await pg.wait_for_timeout(80)
        await pg.evaluate(SELECT, [32, 48]); await pg.click("#selectionPopup [data-quick='highlight']"); await pg.wait_for_timeout(80)
        n = await pg.evaluate("() => document.querySelectorAll('#paper .masked').length")
        check("blur applied", n > 0, n)
        await pg.evaluate(SELECT, [25, 55]); await pg.wait_for_timeout(80)
        check("popup has clear button", await pg.is_visible("#selectionPopup [data-quick='clear']"))
        await pg.click("#selectionPopup [data-quick='clear']"); await pg.wait_for_timeout(120)
        st = await pg.evaluate("() => ({masked: document.querySelectorAll('#paper .masked').length, masks: state.masks.filter(m => m.end > 25 && m.start < 55).length, marks: state.marks.filter(m => m.end > 25 && m.start < 55).length})")
        check("clear removes all blur and marks in range", st == {"masked": 0, "masks": 0, "marks": 0}, st)
        # 패널의 서식 해제도 블러를 지움
        await pg.evaluate(SELECT, [60, 70]); await pg.click("#selectionPopup [data-quick='blur']"); await pg.wait_for_timeout(80)
        await pg.evaluate("() => choose('marks')"); await pg.wait_for_timeout(100)
        await pg.evaluate(SELECT, [60, 70])
        await pg.click("#controls [data-mark='clear']"); await pg.wait_for_timeout(120)
        check("panel clear removes blur", await pg.evaluate("() => state.masks.filter(m => m.end > 60 && m.start < 70).length") == 0)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
