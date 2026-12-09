import asyncio, sys
from harness import *
from test_parity import SETUP
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))

async def parity(pg, name):
    await pg.evaluate("async () => { render(); await document.fonts.ready; await new Promise(r => setTimeout(r, 250)); render(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }")
    prev = await preview_png(pg); exp, _ = await export_png(pg)
    prev.save(f"out/v3_{name}_preview.png"); exp.save(f"out/v3_{name}_export.png")
    cmp = exp if abs(prev.size[0] - exp.size[0]) <= 1 else exp.resize(prev.size, Image.LANCZOS)
    same, frac, _ = diff(prev, cmp)
    check(f"parity {name}", same and frac is not None and frac < (0.01 if cmp is exp else 0.03), (prev.size, exp.size, frac))
    return exp

async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        # 탭 구성 · 중복 제거
        tabs = await pg.evaluate("() => [...document.querySelectorAll('#nav [data-tab]')].map(b => b.dataset.tab)")
        check("left nav: theme tab + insert tab", tabs == ["source","theme","type","paragraph","dialogue","people","insert","design"], tabs)
        await pg.click('#nav [data-tab="type"]')
        check("no separate colour sub-tab (colours sit next to their settings)", await pg.evaluate("() => !document.querySelector('[data-sub-tab=\"type:color\"]') && document.querySelectorAll('#controls input[type=color][data-key=\"color\"]').length === 1"))
        await pg.click('#nav [data-tab="theme"]')
        dup = await pg.evaluate("() => [document.querySelectorAll('#controls input[type=color]').length, document.querySelectorAll('#controls [data-full-theme]').length, document.querySelectorAll('#controls [data-color-theme]').length]")
        check("theme tab has colour themes + full themes only", dup[0] == 0 and dup[1] == 9 and dup[2] == 12, dup)
        await pg.click('#nav [data-tab="people"]')
        check("character card has its colours", await pg.evaluate("() => !!document.querySelector('.char-card input[type=color][data-char-color]')"))
        # 색상 테마 (이미 칠한 형광펜도 바뀜)
        await pg.evaluate("() => { state.marks = [{start: 30, end: 40, kind: 'highlight', color: '#f2d76b', opacity: .6, mode: 'full'}]; }")
        await pg.click('#nav [data-tab="theme"]')
        oi = await pg.evaluate("() => COLOR_THEMES.findIndex(t => t.name === 'Wind')")
        await pg.click(f'[data-color-theme="{oi}"]')
        st = await pg.evaluate("() => ({bg: state.style.background, c: state.style.color, q: state.style.quoteColor, pa: state.style.parenColor, ch: state.style.characters.map(c=>c.color)})")
        check("colour theme sets several colours", st["bg"] == "#f4fbfb" and st["q"] == "#1b6f80" and st["pa"] == "#58767e" and st["ch"][0] == "#1b6f80", st)
        hm = await pg.evaluate("() => state.marks[0].color")
        check("existing highlight recoloured by theme", hm == "#bfece6", hm)
        await parity(pg, "colortheme")
        # 캔버스 크기 프리셋 / 직접 입력
        await pg.click('#nav [data-tab="design"]'); await pg.click('[data-design-tab="layout"]')
        await pg.click('[data-canvas="1080x1350"]')
        img, _ = await export_png(pg)
        check("1080x1350 preset exports that size", img.size == (1080, 1350), img.size)
        await pg.locator('input[type=range][data-key="canvasHeight"]').evaluate("e => { e.value = 900; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        img, _ = await export_png(pg)
        check("custom canvas height", img.size == (1080, 900), img.size)
        # 배경 사진 왼쪽 칸 (예시 같은 배치)
        await pg.evaluate("""async () => { state.style.width = 1200; state.style.ratio = 'custom'; state.style.canvasHeight = 540; state.style.valign = 'center'; state.style.background = '#f4f4f4'; state.style.color = '#333333';
            state.text = '그녀가 무섭다면 그 공포의 아가리를 제 손으로 찢어발기든가, 안 되면 밤새도록 불을 다 켜 놓고 이대로 붙잡고 앉아 떨 것이다.'; $('text').value = state.text;
            let c=document.createElement('canvas');c.width=500;c.height=600;let g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,500,600);g.lineWidth=12;g.beginPath();g.arc(250,300,180,0,7);g.stroke();
            state.style.bgImage = await storeMedia(await new Promise(r=>c.toBlob(r,'image/png'))); state.style.bgArea = 'left'; state.style.bgSize = 42; render(); panel(); }""")
        info = await pg.evaluate("() => { const p = $('paper'), w = p.querySelector('.typeset-wrapper').getBoundingClientRect(), r = p.getBoundingClientRect(), im = p.querySelector('.page-bg img').getBoundingClientRect(); const k = r.width / 1200; return {textLeft: Math.round((w.left - r.left)/k), imgRight: Math.round((im.right - r.left)/k)}; }")
        check("text sits beside the left photo panel", info["textLeft"] >= info["imgRight"], info)
        exp = await parity(pg, "bg_left_panel")
        check("panel layout export size", exp.size == (1200, 540), exp.size)
        await pg.evaluate("() => { state.style.bgArea = 'top'; state.style.bgHeight = 200; state.style.canvasHeight = 700; render(); }")
        await parity(pg, "bg_top_band")
        await pg.evaluate("() => { state.style.bgImage = ''; state.style.ratio = 'auto'; state.style.width = 640; render(); }")
        # HTML 블록
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {}])
        await pg.click('#nav [data-tab="insert"]')
        await pg.click('[data-sub-tab="insert:html"]')
        await pg.click("#addHtml")
        ta = pg.locator("textarea[data-html-edit]").first
        await ta.fill('<table style="border-collapse:collapse;width:100%"><tr><td style="border:1px solid;padding:4px">표 칸</td><td style="border:1px solid;padding:4px"><b>굵게</b></td></tr></table><img src="x" onerror="window.__pwned=1"><script>window.__pwned=2</script><a href="javascript:alert(1)">링크</a>')
        await ta.dispatch_event("change")
        await pg.wait_for_timeout(300)
        safe = await pg.evaluate("() => ({pwned: window.__pwned || 0, script: !!document.querySelector('#paper .html-block script'), onerr: !!document.querySelector('#paper .html-block [onerror]'), js: !!document.querySelector('#paper .html-block a[href^=javascript]'), table: !!document.querySelector('#paper .html-block table')})")
        check("HTML block renders and is sanitised", safe == {"pwned": 0, "script": False, "onerr": False, "js": False, "table": True}, safe)
        await pg.evaluate("() => { state.htmlBlocks[0].html = state.htmlBlocks[0].html.replace(/<img[^>]*>/, ''); render(); panel(); }")
        await pg.locator('input[data-html-width]').evaluate("e => { e.value = 60; e.dispatchEvent(new Event('input', {bubbles:true})); e.dispatchEvent(new Event('change', {bubbles:true})); }")
        await pg.select_option('select[data-html-align]', 'right')
        w = await pg.evaluate("() => { const b = document.querySelector('#paper .html-block'), body = document.querySelector('#paper .typeset-body'); return [Math.round(b.getBoundingClientRect().width / body.getBoundingClientRect().width * 100), Math.round(body.getBoundingClientRect().right - b.getBoundingClientRect().right)] }")
        check("HTML block width 60% aligned right", abs(w[0] - 60) <= 1 and abs(w[1]) <= 1, w)
        await parity(pg, "html_block")
        # 끌어서 옮기기
        src = await pg.locator("#paper .html-block").bounding_box()
        dst = await pg.locator("#paper p[data-para-index='1']").bounding_box()
        await pg.mouse.move(src["x"] + 20, src["y"] + 10); await pg.mouse.down()
        await pg.mouse.move(dst["x"] + 30, dst["y"] + 2, steps=8); await pg.mouse.up()
        at = await pg.evaluate("() => state.htmlBlocks[0].at")
        check("drag HTML block before para 2", at == 1, at)
        # 원문 수정 시 위치 유지
        await pg.evaluate("() => { const t = $('text'); t.value = '맨 앞 문단\\n\\n' + t.value; t.oninput(); }")
        at = await pg.evaluate("() => state.htmlBlocks[0].at")
        check("HTML block follows paragraph after edit", at == 2, at)
        # 글 감싸기: 맨 아래 사진을 감싸기로 바꾸면 마지막 문단 앞으로
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {"photos": True}])
        src = await pg.locator('#paper .photo-node[data-photo-id="p2"]').bounding_box()
        dst = await pg.locator("#paper p[data-para-index='3']").bounding_box()
        await pg.mouse.move(src["x"] + src["width"] / 2, src["y"] + src["height"] / 2); await pg.mouse.down()
        await pg.mouse.move(dst["x"] + dst["width"] * 0.15, dst["y"] + dst["height"] / 2, steps=12); await pg.mouse.up()
        st = await pg.evaluate("() => { const x = state.photos.find(x=>x.id==='p2'); const n = document.querySelector('#paper .photo-node[data-photo-id=p2]'), p = n.nextElementSibling; return [x.at, x.width, getComputedStyle(n).float, p && p.tagName, p && Math.round(p.querySelector('span').getBoundingClientRect().left - n.getBoundingClientRect().right) > 0]; }")
        check("drop into paragraph middle wraps text beside photo", st[0] == 3 and st[2] == "left" and st[3] == "P" and st[4], st)
        # 문단 도구막대
        await pg.hover("#paper p[data-para-index='2']")
        tb = await pg.evaluate("() => { const t = document.querySelector('#paper p[data-para-index=\"2\"] .para-tools'); return [getComputedStyle(t).display, t.querySelectorAll('.tool-sep').length, [...t.querySelectorAll('button')].map(b => b.getAttribute('aria-label'))]; }")
        check("new paragraph toolbar", tb[0] == "flex" and tb[1] == 2 and "문단 삭제" in tb[2], tb)
        await pg.locator("#paper p[data-para-index='2'] .para-tools").screenshot(path="out/v3_toolbar.png")
        # 원문 비우기: 사진·구분선·HTML까지, 실행 취소 한 번에 복구
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {"photos": True}])
        await pg.evaluate("() => { state.htmlBlocks = [{id:'h1', at:0, html:'<b>x</b>'}]; render(); commit(); }")
        pg.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.click("#clear")
        await pg.wait_for_timeout(200)
        st = await pg.evaluate("() => [state.text.length, state.photos.length, state.dividers.length, state.htmlBlocks.length]")
        check("clear removes text, photos, dividers, HTML", st == [0, 0, 0, 0], st)
        await pg.click("#undo")
        st = await pg.evaluate("() => [state.text.length > 0, state.photos.length, state.dividers.length, state.htmlBlocks.length]")
        check("one undo restores everything", st == [True, 2, 3, 1], st)
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
        # 모바일 7개 탭
        b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
        boxes = await pg.evaluate("() => [...document.querySelectorAll('#mobiletabs button')].map(b => Math.round(b.getBoundingClientRect().width))")
        check("8 mobile tabs fit", len(boxes) == 8 and min(boxes) >= 46, boxes)
        await pg.screenshot(path="out/v3_mobile.png")
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed"); sys.exit(1 if bad else 0)
asyncio.run(main())
