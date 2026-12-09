import asyncio, sys
from harness import *
from test_parity import SETUP
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))
LONG = "\n\n".join([f"{i+1}번째 문단. 오전에 수리한 청장 배관 덮개 철판이 다시 덜컹거렸다. DUX-{i} 는 고개를 들었다." for i in range(9)] + ['DUX-4 | "Looks like Major Vice is in a hurry to close the books at fifteen hundred."\n(바이스 소령께서 장부 마감하느라 마음이 급하신가)'])
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        # ── 세로쓰기(Japanese) + 가로형 캔버스 + 사진 ──
        await pg.evaluate(SETUP, [{"font": "serif"}, {"photos": True}])
        await pg.evaluate("(t) => { state.text = t; $('text').value = t; state.photos.forEach(x => x.at = x.id === 'p1' ? 2 : -1); state.dividers = []; render(); }", LONG)
        await pg.click('#nav [data-tab="theme"]'); await pg.click('[data-full-theme="Japanese"]')
        await pg.evaluate("() => { state.style.width = 1200; state.style.ratio = 'custom'; state.style.canvasHeight = 675; state.style.title = '제목'; state.style.pageLabel = '123'; render(); }")
        await pg.wait_for_timeout(300)
        info = await pg.evaluate("""() => { const p = $('paper'), body = p.querySelector('.typeset-body'), r = p.getBoundingClientRect(), br = body.getBoundingClientRect();
            const ph = [...p.querySelectorAll('.photo-node')].map(n => { const q = n.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)]; });
            return { overflowY: body.scrollHeight - body.clientHeight, bodyBottomInside: br.bottom <= r.bottom + 1, ov: getComputedStyle(body).overflow, photos: ph }; }""")
        check("vertical: no text cut at bottom of fixed canvas", info["overflowY"] <= 1 and info["bodyBottomInside"], info)
        check("vertical: photos have sensible size", all(w > 30 and h > 30 for w, h in info["photos"]), info["photos"])
        await pg.hover("#paper p[data-para-index='3']"); await pg.wait_for_timeout(150)
        tb = await pg.locator("#paper p[data-para-index='3'] .para-tools").evaluate("t => { const r = t.getBoundingClientRect(), pr = $('paper').getBoundingClientRect(); return [getComputedStyle(t).display, r.height > 15, r.top >= pr.top - 1 && r.left >= pr.left - 1]; }")
        check("vertical: paragraph toolbar visible (not clipped)", tb == ["flex", True, True], tb)
        await pg.mouse.move(5, 5)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        cmp = exp if abs(prev.size[0] - exp.size[0]) <= 1 else exp.resize(prev.size, Image.LANCZOS)
        same, frac, _ = diff(prev, cmp); prev.save("out/v4_vertical_preview.png"); exp.save("out/v4_vertical_export.png")
        check("vertical: preview = export", same and frac < 0.03, (prev.size, exp.size, frac))
        # 사진 끌어서 다른 세로 줄 사이로 → 사라지지 않음
        src = await pg.locator('#paper .photo-node[data-photo-id="p1"]').bounding_box()
        dst = await pg.locator("#paper p[data-para-index='5']").bounding_box()
        await pg.mouse.move(src["x"] + src["width"] / 2, src["y"] + src["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(dst["x"] + dst["width"] + 2, dst["y"] + dst["height"] / 2, steps=10)
        guide = await pg.evaluate("() => !!document.querySelector('#paper.vmode p.drop-before, #paper.vmode p.drop-after')")
        await pg.mouse.up(); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => { const x = state.photos.find(x => x.id === 'p1'); const n = document.querySelector('#paper .photo-node[data-photo-id=p1]').getBoundingClientRect(); return [x.at, Math.round(n.width), Math.round(n.height)]; }")
        check("vertical: drag photo to new column keeps it visible", st[0] == 5 and st[1] > 30 and st[2] > 30 and guide, (st, guide))
        # ── 구분선: 위아래 여백, 선택 해제, 위치 칸 없음 ──
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        await pg.evaluate("() => { state.dividers = [{id: 'd1', at: 2, kind: 'solid'}]; render(); }")
        await pg.click("#paper .ornament-node"); await pg.wait_for_timeout(150)
        sel = await pg.evaluate("() => [!!document.querySelector('#paper .divider-selected'), !!document.querySelector('.divider-row.active'), !!document.querySelector('[data-divider-at]')]")
        check("divider click selects it; no position select", sel == [True, True, False], sel)
        await pg.locator('input[data-divider-gap]').evaluate("e => { e.value = 40; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); }")
        m = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper .ornament-node')).marginTop")
        check("divider gap adjustable", m == "40px", m)
        await pg.click("#paper p[data-para-index='0']"); await pg.wait_for_timeout(150)
        sel = await pg.evaluate("() => [!!document.querySelector('#paper .divider-selected'), !!document.querySelector('.divider-row.active'), selectedDivider]")
        check("clicking elsewhere clears divider selection", sel == [False, False, None], sel)
        # ── HTML 블록 전체 비율 축소 ──
        await pg.evaluate("(h) => { state.htmlBlocks = [{id: 'h1', at: 1, html: h}]; render(); }", '<div style="border:2px solid;padding:12px;font-size:22px">ARCH WINTER FESTIVAL 겨울 축제 안내문 블록</div>')
        h100 = await pg.evaluate("() => { const b = document.querySelector('#paper .html-block'); return [b.offsetWidth, b.offsetHeight]; }")
        await pg.evaluate("() => { state.htmlBlocks[0].width = 50; render(); }")
        h50 = await pg.evaluate("() => { const b = document.querySelector('#paper .html-block'); return [b.offsetWidth, b.offsetHeight]; }")
        check("HTML block scales as a whole (width and height halve)", abs(h50[0] - h100[0] / 2) <= 2 and abs(h50[1] - h100[1] / 2) <= 3, (h100, h50))
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp); prev.save("out/v4_html_prev.png"); exp.save("out/v4_html_exp.png")
        check("scaled HTML block: preview = export", same and frac < 0.03, frac)
        # ── 사진 → 삽화 칸 ──
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {"photos": True}])
        await pg.click('#paper .photo-node[data-photo-id="p2"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-photo-art="left"]'); await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.style.bgArea, !!state.style.bgImage, state.photos.length, state.style.ratio, tab + ':' + designTab]")
        check("photo becomes left illustration panel", st == ["left", True, 1, "auto", "design:bg"], st)
        await pg.locator('#previewarea').screenshot(path='out/v4_art.png')
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
asyncio.run(main())
