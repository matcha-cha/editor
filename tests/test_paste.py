"""일본어 대사 + 빈 줄 + (번역) 붙여 넣기, 대사 문단 들여쓰기"""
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
        await pg.evaluate("() => { $('text').value = ''; $('text').oninput(); }")
        await pg.click("#text")
        await pg.evaluate("""() => { const dt = new DataTransfer(); dt.setData('text/plain', '「へえ、本当に具合悪いんだ。俺はこんなに元気なのにね。」\\r\\n\\r\\n(헤에, 진짜 상태 안 좋네. 나는 이렇게 멀쩡한데.)\\r\\n\\r\\n그는 웃었다.');
          $('text').dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); }""")
        await pg.wait_for_timeout(200)
        t = await pg.evaluate("() => state.text")
        check("translation joined to dialogue paragraph", t.split("\n\n")[0].endswith("멀쩡한데.)") and t.count("\n\n") == 1, repr(t))
        check("preview shows two paragraphs", await pg.evaluate("() => document.querySelectorAll('#paper p[data-para-index]').length") == 2)
        # 들여쓰기는 지문에만
        await pg.evaluate("() => { $('text').value = '민호 | “그냥.”\\n(괄호 번역)\\n\\n“따옴표 대사”\\n\\n지문 문단은 들여 쓴다.'; $('text').oninput(); state.style.indent = 20; state.style.width = 560; render(); }")
        ind = await pg.evaluate("() => [...document.querySelectorAll('#paper p[data-para-index]')].map(p => p.style.textIndent)")
        check("dialogue not indented, narration indented", ind == ["0px", "0px", "20px"], ind)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
