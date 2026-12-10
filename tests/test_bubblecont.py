"""말풍선: 같은 화자가 이어 말하면 이름은 맨 위에만, 말풍선은 가깝게"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
TEXT = "홍예준 | “그런데 서로나. 너는.”\n\n홍예준 | “……마지막으로 본 거 말고.”\n\n홍예준 | “이거. 처음 만들어 본 게 언제야.”\n\n서로나 | “기억 안 나.”\n\n홍예준 | “그래.”\n\n그는 웃었다.\n\n홍예준 | “다시.”"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("(t) => { $('text').value = state.text = t; detectSpeakers(); state.style.speakerMode = 'bubble'; render(); }", TEXT)
        names = await pg.evaluate("() => [...document.querySelectorAll('#paper p[data-para-index]')].map(p => p.querySelector('.speaker-label')?.textContent.trim() || '')")
        check("name only at the start of each run", names == ["홍예준", "", "", "서로나", "홍예준", "", "홍예준"], names)
        gaps = await pg.evaluate("() => { const ps = [...document.querySelectorAll('#paper p[data-para-index]')]; return ps.slice(0, -1).map((p, i) => Math.round(ps[i + 1].getBoundingClientRect().top - p.getBoundingClientRect().bottom)) }")
        check("same speaker bubbles sit closer than a speaker change", gaps[0] < gaps[2] and gaps[1] < gaps[2], gaps)
        await pg.evaluate("() => { state.style.speakerMode = 'stack'; render(); }")
        names = await pg.evaluate("() => [...document.querySelectorAll('#paper .speaker-label')].length")
        check("other dialogue styles unchanged", names == 6, names)
        await pg.evaluate("() => { state.style.speakerMode = 'bubble'; render(); }"); await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
