"""화면 언어(KO/EN/JA): 브라우저 언어 따라 시작, 고르면 기억, 남은 한글 없음, 저장 이미지는 언어와 무관"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
LEFT = """() => {
  const out = new Set();
  const skip = el => el.closest('#paper, #text, #paperFrame, .archive-preview, script, style');
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; if (/[가-힣]/.test(n.nodeValue) && !skip(n.parentElement) && n.parentElement.offsetParent !== null) out.add(n.nodeValue.trim().slice(0, 60)); }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]')) { if (skip(el)) continue; for (const a of ['title','aria-label','placeholder']) { const v = el.getAttribute(a); if (v && /[가-힣]/.test(v)) out.add('@' + v.slice(0, 60)); } }
  return [...out];
}"""
async def tour(pg):
    left = set()
    left.update(await pg.evaluate(LEFT))
    tabs = await pg.evaluate("() => [...document.querySelectorAll('#nav [data-tab]')].map(b => b.dataset.tab)")
    for t in tabs:
        await pg.click(f'#nav [data-tab="{t}"]'); await pg.wait_for_timeout(100)
        n = await pg.evaluate("() => document.querySelectorAll('#controls .subtabs button, #controls [data-subtab], #controls [data-design-tab]').length")
        for i in range(max(n, 1)):
            await pg.evaluate("(i) => document.querySelectorAll('#controls .subtabs button, #controls [data-subtab], #controls [data-design-tab]')[i]?.click()", i)
            await pg.wait_for_timeout(80)
            await pg.evaluate("() => document.querySelectorAll('#controls details').forEach(d => d.open = true)")
            left.update(await pg.evaluate(LEFT))
    for btn, close in [("#helpBtn", "#helpClose"), ("#archiveBtn", "#arcClose"), ("#presets", "#closePreset")]:
        await pg.click(btn); await pg.wait_for_timeout(400)
        left.update(await pg.evaluate(LEFT))
        await pg.click(close); await pg.wait_for_timeout(150)
    return left
async def main():
    serve()
    imgs = {}
    async with async_playwright() as p:
        for loc, want in [("en-US", "en"), ("ja-JP", "ja"), ("ko-KR", "ko"), ("fr-FR", "ko")]:
            b, pg, errors = await open_page(p, width=1600, height=1000, locale=loc)
            got = await pg.evaluate("() => [uiLang, document.documentElement.lang, document.getElementById('uiLang').value]")
            check(f"{loc}: starts in {want}", got == [want, want, want], got)
            if want != "ko" or loc == "ko-KR":
                await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
                await pg.evaluate("() => { state.style.title = '제목'; state.style.creditBook = '책'; state.style.creditPage = '12'; state.style.creditFormat = 'author'; state.style.pageLabel = '1'; render(); }")
                await pg.mouse.move(2, 2)
                exp, _ = await export_png(pg)
                imgs[want] = exp
            if want in ("en", "ja"):
                await pg.click("#emptySample") if await pg.locator("#emptySample").is_visible() else None
                left = [t for t in await tour(pg) if "……왜" not in t]
                check(f"{want}: no Korean left in the UI", not left, left[:8])
            errs = [e for e in errors if "404" not in e]
            check(f"{loc}: no JS errors", not errs, errs)
            await b.close()
        # 저장 이미지는 화면 언어와 상관없이 같다
        for l in ("en", "ja"):
            same, frac, _ = diff(imgs["ko"], imgs[l])
            check(f"export identical ko vs {l}", same and frac is not None and frac < 0.001, frac)
        # 고르면 기억하고, 작업은 그대로
        b, pg, errors = await open_page(p, width=1400, height=900, locale="ko-KR")
        await pg.evaluate("() => { $('text').value = state.text = '안녕\\n\\n두 번째'; render(); commit(); persist(); }")
        await pg.select_option("#uiLang", "ja"); await pg.wait_for_load_state("load"); await pg.wait_for_timeout(700)
        got = await pg.evaluate("() => [uiLang, state.text, document.querySelector('#export').innerText.includes('保存')]")
        check("switch to JA reloads, keeps text", got[0] == "ja" and got[1] == "안녕\n\n두 번째" and got[2], got)
        await pg.reload(); await pg.wait_for_timeout(500)
        check("choice remembered", await pg.evaluate("() => uiLang") == "ja")
        await pg.select_option("#uiLang", "ko"); await pg.wait_for_load_state("load"); await pg.wait_for_timeout(700)
        check("back to KO", await pg.evaluate("() => [uiLang, document.querySelector('#export').innerText.includes('저장')]") == ["ko", True])
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
