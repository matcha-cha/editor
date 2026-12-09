"""감싸기 사진에 마우스를 올리면 × 삭제 버튼이 뜨고, 누르면 지워진다 (저장 이미지에는 없음)"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        from PIL import Image; Image.new("RGB", (120, 80), (200, 60, 60)).save("/tmp/pd.png")
        await pg.evaluate("() => choose('images')")
        await pg.set_input_files("#photoUpload", "/tmp/pd.png"); await pg.wait_for_timeout(800)
        await pg.evaluate("() => { const x = state.photos[0]; x.at = 2; x.align = 'wrap-left'; x.width = 40; selectedPhoto = null; render(); commit(); }")
        await pg.mouse.move(2, 2); await pg.wait_for_timeout(200)
        btn = pg.locator("#paper .photo-node .photo-hover-del")
        check("button hidden before hover", await btn.count() == 1 and not await btn.is_visible())
        # 미리보기 = 저장 (× 버튼은 이미지에 안 들어감)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        bb = await pg.locator("#paper .photo-node").bounding_box()
        await pg.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2); await pg.wait_for_timeout(150)
        check("button visible on hover", await btn.is_visible())
        db = await btn.bounding_box()
        check("button inside photo top-right", db["x"] + db["width"] <= bb["x"] + bb["width"] + 1 and db["y"] >= bb["y"] - 1 and db["x"] > bb["x"] + bb["width"] / 2, (db, bb))
        await btn.click(); await pg.wait_for_timeout(250)
        check("photo deleted", await pg.evaluate("() => state.photos.length") == 0 and await pg.locator("#paper .photo-node").count() == 0)
        await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(250)
        check("undo restores", await pg.evaluate("() => state.photos.length") == 1)
        # 선택하면 × 대신 도구막대
        bb = await pg.locator("#paper .photo-node").bounding_box()
        await pg.mouse.click(bb["x"] + bb["width"] / 2, bb["y"] + bb["height"] / 2); await pg.wait_for_timeout(200)
        check("selected: toolbar instead of hover ×", await pg.locator("#paper .photo-node .obj-tools").count() == 1 and await pg.locator("#paper .photo-node .photo-hover-del").count() == 0)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
        # 모바일: 마우스가 없으니 × 안 뜸, 눌러서 선택하면 아래 막대에 삭제
        b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { state.photos = [{id: 'm1', at: 2, align: 'wrap-left', width: 40, gap: 12, src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', aspect: 1.5, line: 'none', border: 0, color: '#000', radius: 0}]; render(); }")
        await pg.wait_for_timeout(200)
        check("mobile: × not shown", not await pg.locator("#paper .photo-hover-del").is_visible())
        await pg.locator("#paper .photo-node").tap(); await pg.wait_for_timeout(250)
        check("mobile: bottom bar has delete", "삭제" in (await pg.locator("#mobileParaBar").inner_text()))
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
