"""병기 대사: 한국어만이면 인물 색 + 따옴표 자동, 따옴표 숨기기면 전부 숨김"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
TEXT = '미나 | "Hello there."\n(안녕하세요.)\n\n“Good night.”\n(잘 자.)\n\n지문입니다.'
P0 = "() => document.querySelector('#paper p[data-para-index=\"0\"]').innerText.replace(/\\n/g,' ').trim()"
P1 = "() => document.querySelector('#paper p[data-para-index=\"1\"]').innerText.replace(/\\n/g,' ').trim()"
COL = "() => [...document.querySelectorAll('#paper p[data-para-index=\"0\"] span[data-offset]')].filter(s => /안녕/.test(s.textContent)).map(s => getComputedStyle(s).color)"
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("(t) => { $('text').value = state.text = t; state.style.speakerMode = 'inline'; state.style.parenColor = '#888888'; state.style.quoteColor = '#225588'; render(); detectSpeakers(); state.style.characters.find(c => c.name === '미나').color = '#cc2244'; render(); }", TEXT)
        await pg.wait_for_timeout(200)
        await pg.evaluate("() => { state.style.bilingualMode = 'ko'; render(); }")
        t0, t1 = await pg.evaluate(P0), await pg.evaluate(P1)
        check("ko: quotes added", '"안녕하세요."' in t0 and "“잘 자.”" in t1 and "(" not in t0 + t1 and "Hello" not in t0, [t0, t1])
        cols = await pg.evaluate(COL)
        check("ko: character color, not paren color", cols and all(c == "rgb(204, 34, 68)" for c in cols), cols)
        c1 = await pg.evaluate("() => [...document.querySelectorAll('#paper p[data-para-index=\"1\"] span[data-offset]')].filter(s => /잘/.test(s.textContent)).map(s => getComputedStyle(s).color)")
        check("ko: unassigned uses dialogue default color", c1 and all(c == "rgb(34, 85, 136)" for c in c1), c1)
        await pg.evaluate("() => { state.style.hideQuotes = true; render(); }")
        t0, t1 = await pg.evaluate(P0), await pg.evaluate(P1)
        check("ko + hide quotes: no quotes", not any(q in t0 + t1 for q in '"“”()'), [t0, t1])
        await pg.evaluate("() => { state.style.hideQuotes = false; state.style.bilingualMode = 'original'; render(); }")
        t0, t1 = await pg.evaluate(P0), await pg.evaluate(P1)
        check("original: keeps its quotes", '"Hello there."' in t0 and "“Good night.”" in t1 and "안녕" not in t0, [t0, t1])
        await pg.evaluate("() => { state.style.bilingualMode = 'both'; render(); }")
        t0 = await pg.evaluate(P0)
        check("both: unchanged", '"Hello there."' in t0 and "(안녕하세요.)" in t0, t0)
        # 한국어만에서 글자 선택 → 서식이 제자리에 (위치 어긋나지 않음)
        await pg.evaluate("() => { state.style.bilingualMode = 'ko'; render(); }")
        off = await pg.evaluate("() => { const s = [...document.querySelectorAll('#paper span[data-offset]')].find(s => s.textContent.includes('안녕')); const i = s.textContent.indexOf('안녕'); return +s.dataset.offset + i; }")
        check("offsets map to source", await pg.evaluate("(o) => state.text.slice(o, o + 2)", off) == "안녕", off)
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
