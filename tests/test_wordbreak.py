"""줄바꿈: 글자 단위(기본) / 단어 단위 — 단어 단위면 낱말이 줄 끝에서 갈라지지 않는다"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
TEXT = "짧은 대답이었다. 하지만 이상하게도, 그 한마디가 오래도록 가슴에 남았다. 바람이 불어오는 쪽으로 천천히 걸어가며 우리는 아무 말도 하지 않았다."
# 각 줄이 낱말 중간에서 끝나는지: 줄의 마지막 글자 바로 뒤가 공백/끝이 아니면 갈라진 것
SPLITS = """() => {
  const p = document.querySelector('#paper p'), r = document.createRange(), t = p.textContent;
  const node = [...p.querySelectorAll('span')].length ? null : null;
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let tops = [], chars = [];
  while (w.nextNode()) { const n = w.currentNode; for (let i = 0; i < n.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getClientRects()[0]; if (b) { chars.push(n.nodeValue[i]); tops.push(Math.round(b.top)); } } }
  let splits = 0, lines = 1;
  for (let i = 1; i < chars.length; i++) if (tops[i] > tops[i - 1] + 2) { lines++; if (chars[i - 1] !== ' ' && chars[i] !== ' ' && !/[.,]/.test(chars[i - 1])) splits++; }
  return [lines, splits];
}"""
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 360}, {}])
        await pg.evaluate("(t) => { $('text').value = state.text = t; render(); }", TEXT)
        await pg.evaluate("() => choose('paragraph')"); await pg.wait_for_timeout(150)
        sel = pg.locator('#controls select[data-key="wordBreak"]')
        check("option in Paragraph tab, default char", await sel.count() == 1 and await pg.evaluate("() => state.style.wordBreak") == "char")
        lines, splits = await pg.evaluate(SPLITS)
        check("char mode splits words at line ends", lines > 2 and splits > 0, (lines, splits))
        await sel.select_option("word"); await pg.wait_for_timeout(200)
        lines, splits = await pg.evaluate(SPLITS)
        check("word mode keeps words whole", lines > 2 and splits == 0, (lines, splits))
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export (word mode)", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.writing = 'vertical'; render(); }"); await pg.wait_for_timeout(150)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export (vertical + word)", same and frac is not None and frac < 0.01, frac)
        await pg.evaluate("() => { state.style.writing = 'horizontal'; render(); }")
        await pg.click("#reset"); await pg.wait_for_timeout(200)
        check("tab reset returns to char", await pg.evaluate("() => state.style.wordBreak") == "char")
        await pg.keyboard.press("Escape")
        await pg.fill("#settingSearch", "단어"); await pg.wait_for_timeout(250)
        check("search finds it", "줄바꿈" in await pg.locator("#searchResults").inner_text())
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
