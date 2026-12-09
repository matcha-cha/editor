import asyncio, sys, json, os
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
DOCS = "() => archiveAll().then(d => d.map(x => ({id: x.id, name: x.name, text: x.state.text.slice(0, 12), photos: (x.state.photos||[]).length})))"
async def main():
    serve()
    async with async_playwright() as p:
        from PIL import Image as _I
        _I.new("RGB", (120, 80), (200, 60, 60)).save("out/red.png")
        b = await launch(p)
        ctx = await b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True, locale="ko-KR")
        await ctx.route("**/*", route)
        await ctx.add_init_script("try{localStorage.setItem('excerpt-guide-v1','seen')}catch(e){}")
        pg = await ctx.new_page(); errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept("내 첫 발췌") if d.type == "prompt" else d.accept()))
        await pg.goto("http://127.0.0.1:8765/index.html"); await pg.wait_for_timeout(500)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "size": 26}, {}])
        # 사진 한 장
        await pg.evaluate("() => choose('images')")
        await pg.set_input_files("#photoUpload", "out/red.png"); await pg.wait_for_timeout(600)
        await pg.wait_for_timeout(1700)
        docs = await pg.evaluate(DOCS)
        check("work auto-archived", len(docs) == 1 and docs[0]["photos"] == 1, docs)
        cur1 = await pg.evaluate("() => currentDocId")
        check("current doc set", cur1 == docs[0]["id"], cur1)
        # 보관함 창 → 새 발췌
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        check("archive dialog lists doc", await pg.locator(".archive-item.current").count() == 1)
        await pg.screenshot(path="out/archive_dialog.png")
        await pg.click("#arcNew"); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => ({text: state.text, photos: state.photos.length, size: state.style.size, cur: currentDocId, hist: history.length})")
        check("new doc: empty, style kept", st["text"] == "" and st["photos"] == 0 and st["size"] == 26 and st["cur"] is None, st)
        await pg.fill("#text", "두 번째 발췌입니다.\n\n둘째 문단"); await pg.wait_for_timeout(1800)
        docs = await pg.evaluate(DOCS)
        check("second doc archived", len(docs) == 2, docs)
        cur2 = await pg.evaluate("() => currentDocId")
        # 첫 문서 열기
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        await pg.click(f"[data-doc='{cur1}'] [data-arc='open']"); await pg.wait_for_timeout(400)
        st = await pg.evaluate("() => ({text: state.text.slice(0,6), photos: state.photos.length, src: mediaSrc(state.photos[0]?.src), cur: currentDocId})")
        check("open first doc restores text+photo", st["photos"] == 1 and st["src"].startswith("blob:") and st["cur"] == cur1, st)
        # 이름 바꾸기, 복제, 삭제
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        await pg.click(f"[data-doc='{cur1}'] [data-arc='rename']"); await pg.wait_for_timeout(300)
        await pg.click(f"[data-doc='{cur1}'] [data-arc='copy']"); await pg.wait_for_timeout(300)
        docs = await pg.evaluate(DOCS)
        names = sorted(d["name"] for d in docs)
        check("rename + copy", len(docs) == 3 and "내 첫 발췌" in names and "내 첫 발췌 사본" in names, names)
        copy_id = [d["id"] for d in docs if d["name"].endswith("사본")][0]
        check("current doc cannot be deleted", await pg.locator(f"[data-doc='{cur1}'] [data-arc='delete']").is_disabled())
        await pg.click(f"[data-doc='{copy_id}'] [data-arc='delete']"); await pg.wait_for_timeout(300)
        check("delete copy", len(await pg.evaluate(DOCS)) == 2)
        await pg.click("#arcClose")
        # 사진 없는 문서를 연 채 새로고침해도 첫 문서 사진은 지워지지 않음
        await pg.evaluate(f"() => openDoc('{cur2}')"); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.evaluate(f"() => openDoc('{cur1}')"); await pg.wait_for_timeout(500)
        src = await pg.evaluate("() => mediaSrc(state.photos[0]?.src)")
        check("archived photo survives cleanup", src.startswith("blob:"), src[:20])
        # 백업 만들기
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        async with pg.expect_download() as dl:
            await pg.click("#arcBackup")
        path = os.path.abspath("out/backup_test.json")
        await (await dl.value).save_as(path)
        data = json.load(open(path))
        check("backup contents", data["kind"] == "cha-excerpt-backup" and len(data["docs"]) == 2 and len(data["media"]) == 1, (len(data["docs"]), len(data["media"])))
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await ctx.close()
        # 빈 브라우저에 백업 가져오기
        ctx = await b.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR")
        await ctx.route("**/*", route)
        await ctx.add_init_script("try{localStorage.setItem('excerpt-guide-v1','seen')}catch(e){}")
        pg = await ctx.new_page(); errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto("http://127.0.0.1:8765/index.html"); await pg.wait_for_timeout(600)
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        check("empty archive message", await pg.locator(".archive-empty").count() == 1)
        await pg.set_input_files("#arcImportFile", path); await pg.wait_for_timeout(800)
        docs = await pg.evaluate(DOCS)
        check("import restores docs", len(docs) == 2, docs)
        first = [d for d in docs if d["photos"] == 1][0]["id"]
        await pg.click(f"[data-doc='{first}'] [data-arc='open']"); await pg.wait_for_timeout(500)
        st = await pg.evaluate("() => ({src: mediaSrc(state.photos[0]?.src), size: state.style.size})")
        check("imported doc opens with photo", st["src"].startswith("blob:") and st["size"] == 26, st)
        # 같은 백업을 다시 가져와도 늘지 않음
        await pg.click("#archiveBtn"); await pg.wait_for_timeout(300)
        await pg.set_input_files("#arcImportFile", path); await pg.wait_for_timeout(800)
        check("re-import doesn't duplicate", len(await pg.evaluate(DOCS)) == 2)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors (import)", not errs, errs)
        await ctx.close()
        # 모바일 머리 막대
        b2, pm, errs2 = await open_page(p, width=390, height=844, mobile=True)
        fits = await pm.evaluate("() => { const h=document.querySelector('header .actions'); const r=h.getBoundingClientRect(); return r.right <= innerWidth + 1 && h.scrollWidth <= h.clientWidth + 1 }")
        await pm.screenshot(path="out/archive_mobile_header.png", clip={"x": 0, "y": 0, "width": 390, "height": 140})
        check("mobile header fits", fits)
        await b2.close()
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
