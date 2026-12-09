import asyncio, sys
from harness import *
from test_parity import SETUP

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))


async def select_text(pg, start, end):
    await pg.evaluate(
        """([a, b]) => {
      const spans = [...document.querySelectorAll('#paper [data-offset]')];
      const find = (pos) => { for (const s of spans) { const o = +s.dataset.offset, n = s.firstChild; if (n && pos >= o && pos <= o + n.length) return [n, pos - o]; } };
      const [n1, o1] = find(a), [n2, o2] = find(b);
      getSelection().setBaseAndExtent(n1, o1, n2, o2);
      document.dispatchEvent(new Event('selectionchange'));
    }""",
        [start, end],
    )
    await pg.wait_for_timeout(100)


async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        # 괄호 색·크기 + 대사 기본색 (미리보기 = 저장)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "parenColor": "#c0392b", "parenSize": 80, "quoteColor": "#2e6da4"}, {}])
        info = await pg.evaluate("""() => { const sp = [...document.querySelectorAll('#paper span[data-offset]')];
          const par = sp.find(s => s.textContent.startsWith('(정말')); const q = sp.find(s => s.textContent.startsWith('“……왜'));
          return { pc: par && getComputedStyle(par).color, ps: par && getComputedStyle(par).fontSize, qc: q && getComputedStyle(q).color }; }""")
        check("bracket colour and size", info["pc"] == "rgb(192, 57, 43)" and info["ps"] == "17.6px", info)
        check("unassigned quote colour", info["qc"] == "rgb(46, 109, 164)", info)
        prev = await preview_png(pg)
        exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("parity with bracket styling", same and frac < 0.01, frac)

        # 형광펜: 선택한 채 모양/색/투명도 바꾸면 바로 적용, 기록은 한 번씩
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        await pg.click('[data-tab="type"]')
        await pg.click('[data-sub-tab="type:marks"]')
        st0 = await pg.evaluate("() => state.text.indexOf('느릿하게')")
        await select_text(pg, st0, st0 + 10)
        h0 = await pg.evaluate("() => history.length")
        await pg.select_option("#markMode", "wave")
        m = await pg.evaluate("() => state.marks.filter(m => m.kind === 'highlight')")
        check("changing highlight style applies to selection", len(m) == 1 and m[0]["mode"] == "wave" and m[0]["start"] == st0 and m[0]["end"] == st0 + 10, m)
        await pg.evaluate("() => { const r = $('markOpacity'); for (const v of [0.3, 0.4, 0.5]) { r.value = v; r.dispatchEvent(new Event('input', {bubbles:true})); } r.dispatchEvent(new Event('change', {bubbles:true})); }")
        m = await pg.evaluate("() => state.marks.filter(m => m.kind === 'highlight')")
        h1 = await pg.evaluate("() => history.length")
        check("opacity drag updates one highlight", len(m) == 1 and abs(m[0]["opacity"] - 0.5) < 1e-6, m)
        check("history: one entry per finished change", h1 - h0 == 2, (h0, h1))
        # 글자색은 형광펜 색과 분리
        await pg.evaluate("() => { $('textMarkColor').value = '#123456'; $('textMarkColor').dispatchEvent(new Event('input', {bubbles:true})); $('textMarkColor').dispatchEvent(new Event('change', {bubbles:true})); }")
        st = await pg.evaluate("() => ({c: state.marks.find(m=>m.kind==='color')?.color, h: state.marks.find(m=>m.kind==='highlight')?.color})")
        check("text colour separate from highlight colour", st["c"] == "#123456" and st["h"] != "#123456", st)
        # 견본 클릭
        sw = pg.locator('.swatch[data-for="markColor"]').first
        col = await sw.get_attribute("data-swatch")
        await sw.click()
        hc = await pg.evaluate("() => state.marks.find(m=>m.kind==='highlight')?.color")
        check("swatch click applies colour", hc == col, (hc, col))

        # 도움말 아이콘
        await pg.click('[data-tab="paragraph"]')
        await pg.locator(".help").first.click()
        msg = await pg.inner_text("#catMessage")
        check("help icon shows cat message", len(msg) > 5, msg)
        tip = await pg.locator(".inactive .help").first.get_attribute("data-help")
        check("column gap marked 2단 only", "2단" in tip, tip)

        # 디자인 → 색상
        await pg.click('[data-tab="type"]')
        await pg.click('[data-sub-tab="type:color"]')
        n = await pg.locator("#controls input[type=color]").count()
        check("colours panel lists text colours (background moved to design)", n >= 3, n)
        await pg.locator('#controls input[type=color][data-key="parenColor"]').evaluate("e => { e.value = '#00aa00'; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); }")
        await pg.evaluate("() => panel()")
        await pg.click('[data-color-reset="parenColor"]')
        pcol = await pg.evaluate("() => state.style.parenColor")
        check("reset bracket colour to default", pcol == "", pcol)

        # 사진 크기: 모서리·슬라이더는 비율 유지
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {"photos": True}])
        await pg.click('#paper .photo-node[data-photo-id="p2"]')
        crop0 = await pg.evaluate("() => state.photos.find(x=>x.id==='p2').crop ?? null")
        h = await pg.locator('#paper .photo-node[data-photo-id="p2"] .photo-handle.corner').bounding_box()
        r0 = await pg.locator('#paper .photo-node[data-photo-id="p2"] img').bounding_box()
        await pg.mouse.move(h["x"] + h["width"] / 2, h["y"] + h["height"] / 2)
        await pg.mouse.down()
        await pg.mouse.move(h["x"] - 80, h["y"] - 10, steps=6)
        await pg.mouse.up()
        r1 = await pg.locator('#paper .photo-node[data-photo-id="p2"] img').bounding_box()
        crop1 = await pg.evaluate("() => state.photos.find(x=>x.id==='p2').crop ?? null")
        check("corner drag shrinks photo", r1["width"] < r0["width"] - 40, (r0["width"], r1["width"]))
        check("corner drag keeps aspect ratio", abs(r0["width"] / r0["height"] - r1["width"] / r1["height"]) < 0.03 and crop0 == crop1, (r0, r1, crop0, crop1))
        await pg.click('#paper .photo-node[data-photo-id="p2"]')
        await pg.locator('input[type=range][data-photo-key="width"]').evaluate("e => { e.value = 30; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); }")
        w = await pg.evaluate("() => state.photos.find(x=>x.id==='p2').width")
        check("size slider sets width", w == 30, w)
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    asyncio.run(main())
