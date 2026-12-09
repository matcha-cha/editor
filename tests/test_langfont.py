"""영어 글꼴은 영문자에만, 일본어 글꼴은 가나·한자에만 적용되는지 (구글 글꼴은 로컬 글꼴로 흉내)"""
import asyncio, sys, os
from harness import *
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
BLACK = os.path.join(PRET, "woff2", "Pretendard-Black.woff2")
REG = os.path.join(PRET, "woff2", "Pretendard-Regular.woff2")
CSS = {
    "Cormorant+Garamond": "/* cyrillic */@font-face{font-family:'Cormorant Garamond';font-style:normal;font-weight:400;font-display:swap;src:url(https://fonts.gstatic.com/mock/black.woff2) format('woff2');unicode-range:U+0400-045F;}\n/* latin */@font-face{font-family:'Cormorant Garamond';font-style:normal;font-weight:400;font-display:swap;src:url(https://fonts.gstatic.com/mock/black.woff2) format('woff2');unicode-range:U+0000-00FF, U+0131, U+2018-201F;}",
    "Noto+Serif+JP": "/* [1] */@font-face{font-family:'Noto Serif JP';font-style:normal;font-weight:400;src:url(https://fonts.gstatic.com/mock/reg.woff2) format('woff2');unicode-range:U+3000-30FF, U+4E00-4E8F, U+FF01-FF60;}\n/* latin */@font-face{font-family:'Noto Serif JP';font-style:normal;font-weight:400;src:url(https://fonts.gstatic.com/mock/reg.woff2) format('woff2');unicode-range:U+0000-00FF;}",
}
async def fonts_route(r):
    url = r.request.url
    if "fonts.googleapis.com/css2" in url:
        for k, v in CSS.items():
            if "family=" + k in url:
                return await r.fulfill(body=v, headers={"content-type": "text/css", "access-control-allow-origin": "*"})
        return await r.fulfill(status=404, body="")
    if "fonts.gstatic.com/mock/" in url:
        return await r.fulfill(path=BLACK if "black" in url else REG, headers={"content-type": "font/woff2", "access-control-allow-origin": "*"})
    return await route(r)
WIDTH = """(txt) => { const m = (fam) => { const s = document.createElement('span'); s.style.cssText = 'font-size:40px;white-space:pre;position:absolute;left:-9999px;font-family:' + fam; s.textContent = txt; document.body.append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
  return [m(fontStack(state.style)), m(langFonts(state.style).base)]; }"""
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        await pg.route("**/*", fonts_route)
        await pg.evaluate("() => { $('text').value = 'Hello World 123 “가나다” こんにちは 一丁'; $('text').oninput(); state.style.font = 'serif'; state.style.baseFont = 'serif'; render(); choose('type'); }")
        await pg.click("[data-font-tab='en']"); await pg.wait_for_timeout(100)
        check("english tab has help icon", await pg.locator("#controls .field .help").count() > 0)
        await pg.select_option("#controls select[data-key='font']", "Cormorant Garamond"); await pg.wait_for_timeout(900)
        st = await pg.evaluate("() => ({en: state.style.fontEn, jp: state.style.fontJp, font: state.style.font, stack: fontStack(state.style), css: $('lang-fonts')?.textContent || ''})")
        check("english font stored separately", st["en"] == "Cormorant Garamond" and st["font"] == "serif", st["stack"])
        check("alias only covers latin letters", "U+41-5a" in st["css"] and "U+30" not in st["css"] and "U+400" not in st["css"] and "U+2018" not in st["css"], st["css"][:300])
        w = {t: await pg.evaluate(WIDTH, t) for t in ["Hello", "12345", "“가나다”", "가나다"]}
        check("latin letters use english font", abs(w["Hello"][0] - w["Hello"][1]) > 3, w["Hello"])
        check("digits stay korean font", abs(w["12345"][0] - w["12345"][1]) < 0.5, w["12345"])
        check("quotes and hangul stay korean font", abs(w["“가나다”"][0] - w["“가나다”"][1]) < 0.5, w["“가나다”"])
        await pg.click("[data-font-tab='jp']"); await pg.wait_for_timeout(100)
        await pg.select_option("#controls select[data-key='font']", "Noto Serif JP"); await pg.wait_for_timeout(900)
        st = await pg.evaluate("() => ({en: state.style.fontEn, jp: state.style.fontJp, css: $('lang-fonts').textContent})")
        jp_rules = [l for l in st["css"].splitlines() if "·jp" in l]
        check("japanese kept with english", st["en"] == "Cormorant Garamond" and st["jp"] == "Noto Serif JP", st)
        check("japanese alias only kana/kanji", jp_rules and all("U+0" not in l.split("unicode-range:")[1] and "ff01" not in l.lower().split("unicode-range:")[1] for l in jp_rules), jp_rules)
        await pg.click("[data-font-tab='ko']"); await pg.wait_for_timeout(100)
        await pg.select_option("#controls select[data-key='font']", index=2); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => ({en: state.style.fontEn, jp: state.style.fontJp, font: state.style.font})")
        check("changing korean font keeps others", st["en"] == "Cormorant Garamond" and st["jp"] == "Noto Serif JP" and st["font"] != "serif", st)
        await pg.click("[data-font-tab='en']"); await pg.wait_for_timeout(100)
        check("picker shows current english font", await pg.evaluate("() => $('controls').querySelector('select[data-key=font]').value") == "Cormorant Garamond")
        await pg.select_option("#controls select[data-key='font']", ""); await pg.wait_for_timeout(200)
        check("english can be turned off", await pg.evaluate("() => state.style.fontEn") == "")
        # 예전 저장 방식
        legacy = await pg.evaluate("() => langFonts({font: '\"Cormorant Garamond\", serif', fontEn: '', fontJp: ''})")
        check("legacy combined font read as english slot", legacy == {"en": "Cormorant Garamond", "jp": "", "base": "serif"}, legacy)
        # 미리보기 = 저장 이미지
        await pg.select_option("#controls select[data-key='font']", "Cormorant Garamond"); await pg.wait_for_timeout(600)
        await pg.evaluate("() => { state.style.font = 'serif'; state.style.width = 520; render(); }"); await pg.wait_for_timeout(500)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        prev.save("out/langfont_prev.png"); exp.save("out/langfont_exp.png")
        check("preview = export with language fonts", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
