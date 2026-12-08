import asyncio, sys
from harness import *
from test_parity import SETUP

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail != "" else ""))


LONG = "\n\n".join(f"{i+1}번째 문단입니다. 비가 그치지 않는 저녁, 그는 오래된 책장을 넘기며 지난 계절을 떠올렸다. 숫자 12와 345도 섞여 있다." for i in range(14))


async def parity(pg, name, style, extra, js=""):
    await pg.evaluate(SETUP, [style, extra])
    if js:
        await pg.evaluate("async (js) => { await eval('(async () => {' + js + '})()'); render(); panel(); await document.fonts.ready; await new Promise(r => setTimeout(r, 250)); render(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }", js)
    prev = await preview_png(pg)
    exp, failed = await export_png(pg)
    prev.save(f"out/n_{name}_preview.png")
    exp.save(f"out/n_{name}_export.png")
    same, frac, mean = diff(prev, exp)
    check(f"parity {name}", same and frac is not None and frac < 0.01, (prev.size, exp.size, frac))
    return exp


async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        # ── 미리보기 = 저장 (새 기능들) ──
        await parity(pg, "bubble", {"font": "Pretendard, sans-serif", "speakerMode": "bubble"}, {"avatar": True},
                     "detectSpeakers(); state.style.characters.forEach((c,i)=>{ c.side = i % 2 ? 'right' : 'left'; c.color = i % 2 ? '#8b659c' : '#527b9e'; });")
        n = await pg.evaluate("() => [document.querySelectorAll('#paper .bubble').length, document.querySelectorAll('#paper .side-right').length]")
        check("bubbles rendered with right side", n[0] >= 2 and n[1] >= 1, n)
        await parity(pg, "dot_mark", {"font": "Pretendard, sans-serif", "line": 2.1}, {}, "state.marks=[{start:30,end:40,kind:'dot'}];")
        check("dot mark class", await pg.evaluate("() => !!document.querySelector('#paper .mark-dot')"))
        await parity(pg, "tcy", {"font": "serif", "writing": "vertical", "verticalHeight": 420, "tcy": True}, {})
        check("tcy spans for numbers", await pg.evaluate("() => [...document.querySelectorAll('#paper .tcy')].map(x=>x.textContent).includes('123')"))
        exp = await parity(pg, "ratio_bg_mark", {"font": "Pretendard, sans-serif", "ratio": "4:5", "valign": "center", "watermark": "@excerpt_test", "markPos": "right", "background": "#1f2a3a", "color": "#eef2f6", "bgDim": 55}, {},
                           "let c=document.createElement('canvas');c.width=400;c.height=300;let g=c.getContext('2d');let gr=g.createLinearGradient(0,0,400,300);gr.addColorStop(0,'#e0a050');gr.addColorStop(1,'#2050a0');g.fillStyle=gr;g.fillRect(0,0,400,300);state.style.bgImage=await storeMedia(await new Promise(r=>c.toBlob(r,'image/png')));")
        check("4:5 canvas export is 640x800", exp.size == (640, 800), exp.size)
        await parity(pg, "credit_book", {"font": "Pretendard, sans-serif", "creditBook": "작은 아씨들", "creditAuthor": "루이자 메이 올콧", "creditPublisher": "어느출판", "creditPage": "123", "creditMode": "quote"}, {})
        txt = await pg.evaluate("() => creditText()")
        check("book credit format", txt == "『작은 아씨들』, 루이자 메이 올콧, 어느출판, p.123", txt)
        await pg.evaluate("() => { state.style.creditFormat = 'short'; }")
        txt = await pg.evaluate("() => creditText()")
        check("short credit format", txt == "— 루이자 메이 올콧, 『작은 아씨들』", txt)

        # ── 캔버스 비율 넘침 → 자동 나누기 ──
        await pg.evaluate("""(t) => { state.text = t; $('text').value = t; state.style = {...clone(defaults), width: 640, ratio: '1:1', font: 'Pretendard, sans-serif', title: '제목'}; state.pageBreaks=[]; state.photos=[]; state.dividers=[]; render(); panel(); }""", LONG)
        await pg.wait_for_timeout(200)
        check("overflow note shown", await pg.evaluate("() => !$('overflowNote').hidden"))
        await pg.click("#overflowSplit")
        pages = await pg.evaluate("() => pageRanges().length")
        over = []
        for i in range(pages):
            over.append(await pg.evaluate("(i) => { currentPage = i; render(); return !$('overflowNote').hidden; }", i))
        check("split by canvas height: no page overflows", pages > 1 and not any(over), (pages, over))
        img, _ = await export_png(pg, page=pages - 1)
        check("every page is square", img.size == (640, 640), img.size)

        # ── 자동 높이 모드에서 높이 기준 나누기 ──
        await pg.evaluate("() => { state.style.ratio = 'auto'; state.pageBreaks = []; currentPage = 0; render(); }")
        await pg.click('[data-tab="design"]')
        await pg.click('[data-design-tab="layout"]')
        await pg.fill("#splitValue", "600")
        await pg.dispatch_event("#splitValue", "change")
        await pg.click("#runSplit")
        hs = await pg.evaluate("() => pageRanges().map((_, i) => { currentPage = i; render(); return $('paper').offsetHeight; })")
        check("height split pages all <= 600px", len(hs) > 1 and max(hs) <= 601, hs)

        # ── −/+ 버튼 ──
        await pg.click('[data-tab="type"]')
        await pg.evaluate("() => { state.style.size = 22; panel(); render(); }")
        h0 = await pg.evaluate("() => history.length")
        await pg.click('[data-step="size"][data-dir="1"]')
        v = await pg.evaluate("() => state.style.size")
        check("plus button adds one step", v == 23, v)
        btn = await pg.locator('[data-step="size"][data-dir="1"]').bounding_box()
        await pg.mouse.move(btn["x"] + 5, btn["y"] + 5)
        await pg.mouse.down()
        await pg.wait_for_timeout(1100)
        await pg.mouse.up()
        v = await pg.evaluate("() => state.style.size")
        h1 = await pg.evaluate("() => history.length")
        check("holding plus repeats", v >= 28, v)
        check("one undo step per press", h1 - h0 == 2, (h0, h1))

        # ── 초기화 / 안내 ──
        await pg.click('[data-tab="insert"]')
        await pg.click("#reset")
        msg = await pg.inner_text("#catMessage")
        check("reset on images tab is safe", "초기화할 설정이 없어요" in msg, msg)
        await pg.click('[data-tab="people"]')
        n0 = await pg.evaluate("() => state.style.characters.length")
        await pg.click("#reset")
        n1 = await pg.evaluate("() => state.style.characters.length")
        check("reset on dialogue keeps characters", n0 == n1 and n0 > 0, (n0, n1))
        await pg.click("#undo")
        msg = await pg.inner_text("#catMessage")
        check("undo shows cat guidance", "되돌렸어요" in msg, msg)
        await pg.click("#redo")
        msg = await pg.inner_text("#catMessage")
        check("redo shows cat guidance", "앞으로" in msg or "최근" in msg, msg)

        # ── 사진 좌우로 끌기 ──
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif"}, {"photos": True}])
        box = await pg.locator('#paper .photo-node[data-photo-id="p2"]').bounding_box()
        body = await pg.locator("#paper .typeset-body").bounding_box()
        await pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        await pg.mouse.down()
        await pg.mouse.move(body["x"] + body["width"] * 0.9, box["y"] + box["height"] / 2, steps=10)
        await pg.mouse.up()
        al = await pg.evaluate("() => state.photos.find(x=>x.id==='p2').align")
        check("drag photo right sets align right", al == "right", al)
        box = await pg.locator('#paper .photo-node[data-photo-id="p1"]').bounding_box()
        await pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        await pg.mouse.down()
        await pg.mouse.move(body["x"] + body["width"] * 0.92, box["y"] + box["height"] / 2, steps=10)
        await pg.mouse.up()
        al = await pg.evaluate("() => state.photos.find(x=>x.id==='p1').align")
        check("drag wrapped photo right keeps wrapping", al == "wrap-right", al)
        await pg.evaluate("() => { state.photos.find(x=>x.id==='p2').align = 'left'; render(); }")
        ml = await pg.evaluate("() => getComputedStyle(document.querySelector('#paper .photo-node[data-photo-id=\"p2\"]')).marginLeft")
        check("align select left works", ml == "0px", ml)

        # ── 인물 아이콘 미리보기 ──
        await pg.evaluate(SETUP, [{"font": "serif"}, {"avatar": True}])
        await pg.click('[data-tab="people"]')
        src = await pg.evaluate("() => document.querySelector('.char-icon img')?.src || ''")
        check("character card icon uses stored photo", src.startswith("blob:"), src[:30])

        # ── 저장 설정 기억 ──
        await pg.evaluate("() => { $('format').value = 'jpeg'; $('format').dispatchEvent(new Event('change')); }")
        await pg.reload()
        await pg.wait_for_timeout(500)
        check("export format remembered", await pg.evaluate("() => $('format').value") == "jpeg")
        await pg.evaluate("() => { $('format').value = 'png'; $('format').dispatchEvent(new Event('change')); }")
        check("no JS errors", not [e for e in errors if "404" not in e], [e for e in errors if "404" not in e])
        await b.close()
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


asyncio.run(main())
