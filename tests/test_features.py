import asyncio, json, sys, base64
from harness import *

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + ("  " + str(detail) if detail else ""))


TEXT = "첫 문단입니다.\n\n둘째 문단에는 형광펜이 있어요.\n\n셋째 문단.\n\n넷째 문단."


async def setup(pg, extra_js=""):
    await pg.evaluate(
        """([text, extra]) => {
      state.text = text; $('text').value = text;
      state.style = { ...clone(defaults), width: 600, font: 'Pretendard, sans-serif' };
      state.marks = []; state.masks = []; state.photos = []; state.dividers = []; state.paraAssign = {}; state.pageBreaks = [];
      eval(extra);
      render(); panel(); commit();
    }""",
        [TEXT, extra_js],
    )
    await pg.wait_for_timeout(200)


async def type_into_textarea(pg, pos, insert, delete=0):
    await pg.evaluate(
        """([pos, ins, del]) => { const t = $('text'); t.value = t.value.slice(0,pos) + ins + t.value.slice(pos+del); t.oninput(); }""",
        [pos, insert, delete],
    )


async def desktop_tests(p):
    b, pg, errors = await open_page(p)
    # ── 원문 수정 시 서식 보존 ──
    hl = TEXT.index("형광펜")
    await setup(pg, f"state.marks=[{{start:{hl},end:{hl+3},kind:'highlight',color:'#f2d76b',opacity:.65,mode:'full'}}]; state.paraAssign={{2:'a'}}; state.pageBreaks=[2]; state.dividers=[{{id:'d1',at:3,kind:'solid'}}];")
    await type_into_textarea(pg, 0, "새로 쓴 ")  # insert before everything
    st = await pg.evaluate("() => ({text: state.text, marks: state.marks, pa: state.paraAssign, pb: state.pageBreaks, dv: state.dividers})")
    m = st["marks"][0]
    check("insert keeps highlight on same word", st["text"][m["start"]:m["end"]] == "형광펜", st["text"][m["start"]:m["end"]])
    check("insert keeps para speaker", st["pa"] == {"2": "a"}, st["pa"])
    check("insert keeps page break", st["pb"] == [2], st["pb"])
    # insert a new paragraph at the top → indices shift by 1
    await type_into_textarea(pg, 0, "맨 앞 새 문단\n\n")
    st = await pg.evaluate("() => ({text: state.text, marks: state.marks, pa: state.paraAssign, pb: state.pageBreaks, dv: state.dividers})")
    m = st["marks"][0]
    check("new paragraph: highlight follows text", st["text"][m["start"]:m["end"]] == "형광펜")
    check("new paragraph: speaker shifts to para 3", st["pa"] == {"3": "a"}, st["pa"])
    check("new paragraph: page break shifts", st["pb"] == [3], st["pb"])
    check("new paragraph: divider shifts", st["dv"][0]["at"] == 4, st["dv"])
    # delete second paragraph entirely (incl. separator)
    t = st["text"]
    p1 = t.index("새로 쓴 첫")
    p2 = t.index("둘째")
    await type_into_textarea(pg, p1, "", p2 - p1)
    st = await pg.evaluate("() => ({text: state.text, marks: state.marks, pa: state.paraAssign, pb: state.pageBreaks, dv: state.dividers})")
    m = st["marks"][0]
    check("delete paragraph: highlight survives", st["text"][m["start"]:m["end"]] == "형광펜")
    check("delete paragraph: indexes shift back", st["pa"] == {"2": "a"} and st["dv"][0]["at"] == 3, (st["pa"], st["dv"]))
    # typing inside highlighted word extends it
    pos = st["text"].index("형광펜") + 1
    await type_into_textarea(pg, pos, "X")
    st = await pg.evaluate("() => ({text: state.text, marks: state.marks})")
    m = st["marks"][0]
    check("typing inside highlight extends it", st["text"][m["start"]:m["end"]] == "형X광펜", st["text"][m["start"]:m["end"]])
    # undo restores
    await pg.click("#undo")
    t = await pg.evaluate("() => state.text")
    check("undo restores previous text", "형광펜" in t and "형X" not in t)

    # ── 구분선 여러 개 ──
    await setup(pg)
    await pg.click('[data-tab="insert"]')
    await pg.click('[data-sub-tab="insert:divider"]')
    await pg.click("#addDivider")
    await pg.click("#paper p[data-para-index='2']", position={"x": 5, "y": 5})
    await pg.click("#addDivider")
    n = await pg.evaluate("() => state.dividers.map(d=>d.at)")
    check("two dividers added (end, before para 3)", sorted(n) == [-1, 2], n)
    nodes = await pg.locator("#paper .ornament-node").count()
    check("two divider nodes in preview", nodes == 2, nodes)
    await pg.select_option("select[data-divider-kind]:nth-of-type(1)", "stars")
    kinds = await pg.evaluate("() => state.dividers.map(d=>d.kind)")
    check("divider shape changeable", "stars" in kinds, kinds)
    await pg.locator("[data-divider-remove]").first.click()
    n = await pg.evaluate("() => state.dividers.length")
    check("divider delete", n == 1, n)

    # ── 마우스로 구분선 끌어 옮기기 ──
    await setup(pg, "state.dividers=[{id:'d1',at:-1,kind:'solid'}];")
    src = await pg.locator("#paper .ornament-node").bounding_box()
    dst = await pg.locator("#paper p[data-para-index='1']").bounding_box()
    await pg.mouse.move(src["x"] + src["width"] / 2, src["y"] + src["height"] / 2)
    await pg.mouse.down()
    await pg.mouse.move(dst["x"] + 30, dst["y"] + 2, steps=8)
    await pg.mouse.up()
    at = await pg.evaluate("() => state.dividers[0].at")
    check("mouse drag divider before para 2", at == 1, at)

    # ── 마우스로 문단 끌어 옮기기 (grip) ──
    await setup(pg)
    await pg.mouse.move(2, 2)  # 앞 단계의 마우스 위치 때문에 다른 문단 막대가 떠 있지 않게
    await pg.hover("#paper p[data-para-index='0']")
    grip = await pg.locator("#paper p[data-para-index='0'] .grip").bounding_box()
    dst = await pg.locator("#paper p[data-para-index='2']").bounding_box()
    await pg.mouse.move(grip["x"] + 4, grip["y"] + 4)
    await pg.mouse.down()
    await pg.mouse.move(dst["x"] + 30, dst["y"] + dst["height"] - 1, steps=10)
    await pg.mouse.up()
    t = await pg.evaluate("() => state.text.split(/\\n\\n+/)")
    check("grip drag moves paragraph 1 after paragraph 3", t[2] == "첫 문단입니다.", t)

    # ── 사진: 추가, 글 감싸기, 위/아래 이동, IndexedDB 저장 ──
    await setup(pg)
    await pg.click('[data-tab="insert"]')
    await pg.click('[data-sub-tab="insert:photo"]')
    from PIL import Image as _I
    _I.new("RGB", (300, 200), "#c55").save("out/t.png")
    await pg.set_input_files("#photoUpload", "out/t.png")
    await pg.wait_for_timeout(500)
    src = await pg.evaluate("() => state.photos[0]?.src")
    check("photo stored as IndexedDB reference", str(src).startswith("idb:"), src)
    ls = await pg.evaluate("() => localStorage.getItem('excerpt-workspace-v1').length")
    check("localStorage stays small with photo", ls < 5000, ls)
    # 사진을 2번째 문단 한가운데 오른쪽에 끌어다 놓으면 글 감싸기
    src = await pg.locator("#paper .photo-node").bounding_box()
    dst = await pg.locator("#paper p[data-para-index='1']").bounding_box()
    await pg.mouse.move(src["x"] + src["width"] / 2, src["y"] + src["height"] / 2); await pg.mouse.down()
    await pg.mouse.move(dst["x"] + dst["width"] * 0.85, dst["y"] + dst["height"] / 2, steps=10)
    guide = await pg.evaluate("() => !!document.querySelector('#paper p.drop-wrap-right')")
    await pg.mouse.up()
    check("wrap guide bar shown while dragging", guide)
    w = await pg.evaluate("() => [state.photos[0].align, state.photos[0].width, getComputedStyle(document.querySelector('#paper .photo-node')).float]")
    check("wrap-right floats photo and narrows it", w == ["wrap-right", 40, "right"], w)
    await pg.click('#paper .photo-node'); await pg.wait_for_timeout(150)
    await pg.click('[data-photo-move="-1"]')
    at = await pg.evaluate("() => state.photos[0].at")
    check("photo move up one paragraph", at == 0, at)
    img, failed = await export_png(pg)
    check("export works with IndexedDB photo", img.size[0] == 600)

    # ── 프리셋: 저장 → 다른 설정 → 적용 ──
    await setup(pg, "state.paraAssign={1:'a'};")
    await pg.evaluate("() => { state.style.size = 30; state.style.ornament = 'dots'; }")
    await pg.click("#presets")
    await pg.fill("#presetName", "테스트")
    await pg.click("#savePreset")
    await pg.click("#closePreset")
    await pg.evaluate("() => { state.style.size = 18; render(); }")
    await pg.click("#presets")
    await pg.locator("#presetList button", has_text="테스트").click()
    st = await pg.evaluate("() => ({size: state.style.size, dv: state.dividers.length, pa: state.paraAssign})")
    check("v2 preset applies style, keeps speaker, adds no divider", st == {"size": 30, "dv": 0, "pa": {"1": "a"}}, st)
    # legacy preset (v1 without version) with ornament adds one divider
    await pg.evaluate("() => { presets.push({name:'옛 프리셋', style:{...clone(defaults), ornament:'diamond', ornamentAt:1}}); }")
    await pg.click("#presets")
    await pg.locator("#presetList button", has_text="옛 프리셋").click()
    st = await pg.evaluate("() => state.dividers.map(d=>[d.at,d.kind])")
    check("legacy preset with ornament creates divider", st == [[1, "diamond"]], st)

    # ── 공유 링크 왕복 ──
    url = await pg.evaluate("() => { state.style.dialoguePx = 20; state.style.characters[0].nameColor = '#ff0000'; return location.href.split('#')[0] + '#preset=' + encode({v:2,name:'공유',style:validStyle(state.style)}); }")
    pg2 = await pg.context.new_page()
    pg2.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    await pg2.goto(url)
    await pg2.wait_for_timeout(600)
    st = await pg2.evaluate("() => ({px: state.style.dialoguePx, nc: state.style.characters[0].nameColor})")
    check("shared preset keeps dialogue size and name colour", st == {"px": 20, "nc": "#ff0000"}, st)
    await pg2.close()
    # 예전 공유 링크(pt)는 보이는 크기 그대로 px로
    url = await pg.evaluate("() => { const st = {...validStyle(state.style), dialoguePt: 15}; delete st.dialoguePx; return location.href.split('#')[0] + '#preset=' + encode({v:2,name:'예전',style:st}); }")
    pg2 = await pg.context.new_page()
    pg2.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
    await pg2.goto(url)
    await pg2.wait_for_timeout(600)
    st = await pg2.evaluate("() => [state.style.dialoguePx, 'dialoguePt' in state.style]")
    check("old pt share link → same size in px", st == [20, False], st)
    await pg2.close()

    # ── 내보내기 대화상자 클릭 경로 ──
    await setup(pg)
    got = []
    pg.on("download", lambda d: got.append(d))
    await pg.click("#export")
    await pg.wait_for_function("() => $('exportInfo').textContent.includes('저장 준비됨')")
    await pg.wait_for_timeout(300)
    check("opening the dialog does not download yet", not got, len(got))
    async with pg.expect_download() as dl:
        await pg.click("#download")
    d = await dl.value
    check("download button produces a file", d.suggested_filename.startswith("excerpt-"), d.suggested_filename)
    info = await pg.inner_text("#exportInfo")
    check("export info shows size", "×" in info, info)
    check("no JS errors on desktop", not [e for e in errors if "404" not in e], errors)
    await b.close()


async def migration_test(p):
    old_state = {
        "text": "가\n\n나\n\n다",
        "style": {"ornament": "dots", "ornamentAt": 1, "characters": [{"id": "a", "name": "인물 1", "color": "#527b9e", "avatar": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="}]},
        "assign": {},
        "dark": False,
        "photos": [{"id": "x", "src": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "aspect": 1, "at": 0, "align": "center", "width": 50, "line": "none", "border": 2, "radius": 0, "gap": 12, "color": "#000000"}],
    }
    b, pg, errors = await open_page(p, storage={"excerpt-workspace-v1": json.dumps(old_state), "excerpt-presets-v1": "[]"})
    await pg.wait_for_timeout(800)
    st = await pg.evaluate("() => ({dv: state.dividers, photo: state.photos[0].src, av: state.style.characters[0].avatar, imgs: [...document.querySelectorAll('#paper img')].map(i=>i.src.slice(0,5))})")
    check("old single divider migrated", st["dv"] and st["dv"][0]["at"] == 1 and st["dv"][0]["kind"] == "dots", st["dv"])
    check("old photo moved to IndexedDB", st["photo"].startswith("idb:"), st["photo"][:20])
    check("old avatar moved to IndexedDB", st["av"].startswith("idb:"), st["av"][:20])
    saved = await pg.evaluate("() => JSON.parse(localStorage.getItem('excerpt-workspace-v1')).photos[0].src")
    check("migrated state persisted", saved.startswith("idb:"), saved[:20])
    await pg.reload()
    await pg.wait_for_timeout(800)
    srcs = await pg.evaluate("() => [...document.querySelectorAll('#paper img')].map(i => i.complete && i.naturalWidth)")
    check("photo still shows after reload", srcs and all(srcs), srcs)
    check("no JS errors in migration", not [e for e in errors if "404" not in e], errors)
    await b.close()


async def mobile_tests(p):
    b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
    await setup(pg, "state.dividers=[{id:'d1',at:-1,kind:'solid'}];")
    tr = await pg.evaluate("() => $('paper').style.transform")
    box = await pg.locator("#paperFrame").bounding_box()
    check("mobile preview scaled to fit", box["width"] <= 390, (tr, box))
    # long-press then drag divider with raw touch events via CDP
    cdp = await pg.context.new_cdp_session(pg)
    src = await pg.locator("#paper .ornament-node").bounding_box()
    dst = await pg.locator("#paper p[data-para-index='1']").bounding_box()
    sx, sy = src["x"] + src["width"] / 2, src["y"] + src["height"] / 2
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": sx, "y": sy}]})
    await pg.wait_for_timeout(500)
    steps = 8
    for i in range(1, steps + 1):
        x = sx + (dst["x"] + 20 - sx) * i / steps
        y = sy + (dst["y"] + 1 - sy) * i / steps
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
        await pg.wait_for_timeout(30)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    await pg.wait_for_timeout(200)
    at = await pg.evaluate("() => state.dividers[0].at")
    check("touch long-press drag moves divider", at == 1, at)
    # quick swipe on divider must NOT move it (scroll gesture)
    await setup(pg, "state.dividers=[{id:'d1',at:-1,kind:'solid'}];")
    src = await pg.locator("#paper .ornament-node").bounding_box()
    sx, sy = src["x"] + src["width"] / 2, src["y"] + src["height"] / 2
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": sx, "y": sy}]})
    for i in range(1, 6):
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": sx, "y": sy - i * 30}]})
        await pg.wait_for_timeout(16)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    await pg.wait_for_timeout(200)
    at = await pg.evaluate("() => state.dividers[0].at")
    check("quick swipe does not move divider", at == -1, at)
    # paragraph tools via mobile bar (앞선 쓸기 동작의 관성 스크롤이 끝날 때까지 기다림)
    await pg.wait_for_timeout(1500)
    await pg.tap("#paper p[data-para-index='1']")
    await pg.wait_for_timeout(200)
    vis = await pg.is_visible("#mobileParaBar")
    check("mobile paragraph bar appears", vis)
    await pg.locator("#mobileParaBar button", has_text="↑").tap()
    t = await pg.evaluate("() => state.text.split(/\\n\\n+/)[0]")
    check("mobile bar moves paragraph up", t.startswith("둘째"), t)
    img, failed = await export_png(pg, scale=2)
    check("mobile export at 2x", img.size[0] == 1200, img.size)
    check("no JS errors on mobile", not [e for e in errors if "404" not in e], errors)
    await b.close()


async def main():
    serve()
    async with async_playwright() as p:
        import sys as _s
        if "mobile" not in _s.argv:
            await desktop_tests(p)
            await migration_test(p)
        await mobile_tests(p)
    bad = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)


asyncio.run(main())
