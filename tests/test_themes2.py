"""조판 테마가 대사·괄호·인물 색까지 바탕에 맞추는지, 세로쓰기 구분선이 세로로 서는지"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
def lum(rgb):
    c = [int(x) / 255 for x in rgb.replace("rgb(", "").replace(")", "").split(",")[:3]]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560, "quoteColor": "#2b2a40", "parenColor": "#444444"}, {}])
        await pg.evaluate("() => { state.style.characters.forEach(c => { c.color = '#222233'; c.nameColor = '#222233'; }); render(); choose('theme'); }")
        # 조판은 색을 건드리지 않는다
        before = await pg.evaluate("() => [state.style.background, state.style.color, state.style.quoteColor]")
        for t in ["Literary", "Poem", "Quote", "Archive", "Minimal", "Dialogue"]:
            await pg.click(f'[data-full-theme="{t}"]'); await pg.wait_for_timeout(120)
        after = await pg.evaluate("() => [state.style.background, state.style.color, state.style.quoteColor]")
        check("full themes keep colours", before == after, (before, after))
        check("Midnight·Letter layouts removed, Poem·Quote added", await pg.locator('[data-full-theme="Midnight"]').count() == 0 and await pg.locator('[data-full-theme="Poem"]').count() == 1)
        await pg.click('[data-full-theme="Quote"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-full-theme="Literary"]'); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [state.style.ratio, state.style.padding, state.style.align]")
        check("switching layout clears previous layout shape", st == ["auto", 56, "justify"], st)
        await pg.click('[data-full-theme="Default"]'); await pg.wait_for_timeout(120)
        check("default layout keeps colours too", await pg.evaluate("() => [state.style.background, state.style.color, state.style.quoteColor]") == before)
        i = await pg.evaluate("() => COLOR_THEMES.findIndex(t => t.name === 'Midnight')")
        await pg.click(f'[data-color-theme="{i}"]'); await pg.wait_for_timeout(250)
        cols = await pg.evaluate("""() => { const bg = getComputedStyle($('paper')).backgroundColor;
          const spans = [...document.querySelectorAll('#paper [data-offset]')].filter(s => s.textContent.trim());
          return {bg, colors: [...new Set(spans.map(s => getComputedStyle(s).color))], names: [...document.querySelectorAll('#paper .speaker-label')].map(l => getComputedStyle(l).color)} }""")
        Lb = lum(cols["bg"])
        worst = min(((max(lum(c), Lb) + .05) / (min(lum(c), Lb) + .05)) for c in cols["colors"] + cols["names"])
        check("midnight colour theme: every text colour readable (>= 4.5:1)", worst >= 4.5, round(worst, 2))
        # 세로쓰기 구분선
        await pg.click('[data-full-theme="Japanese"]'); await pg.wait_for_timeout(300)
        await pg.evaluate("() => { state.style.width = 560; render(); }")
        await pg.evaluate("() => { state.dividers = [{id: 'd1', at: 2, kind: 'solid', gap: 12}]; render(); }"); await pg.wait_for_timeout(300)
        box = await pg.evaluate("() => { const r = document.querySelector('#paper .ornament-node').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] }")
        check("vertical writing: divider stands vertically", box[1] > box[0] * 3, box)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        prev.save("out/vdivider_prev.png")
        check("vertical divider preview = export", same and frac is not None and frac < 0.02, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
