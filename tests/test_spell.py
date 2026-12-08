import asyncio, sys
from harness import *
from test_parity import SETUP
async def main():
    serve()
    ok = True
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        await pg.evaluate(SETUP, [{"font": "serif"}, {}])
        await pg.click('#nav [data-tab="source"]')
        await pg.click("#spell")
        st = await pg.evaluate("() => [$('text').spellcheck, $('spell').textContent, localStorage.getItem('excerpt-spell'), $('text').value.length > 10, state.text === $('text').value]")
        print("spell on", st); ok &= st == [True, "맞춤법 ON", "1", True, True]
        await pg.reload(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("() => [$('text').spellcheck, $('spell').textContent]")
        print("remembered", st); ok &= st == [True, "맞춤법 ON"]
        await pg.context.grant_permissions(["clipboard-read", "clipboard-write"])
        await pg.evaluate("() => { window.__opened = null; window.open = (u) => { window.__opened = u; return {}; }; }")
        pg.once("dialog", lambda d: asyncio.ensure_future(d.accept()))
        await pg.click("#speller"); await pg.wait_for_timeout(300)
        st = await pg.evaluate("async () => [window.__opened, (await navigator.clipboard.readText()) === $('text').value]")
        print("checker", st); ok &= bool(st[0] and "nara-speller.co.kr/speller" in st[0] and st[1])
        await pg.click('#nav [data-tab="dialogue"]'); await pg.wait_for_timeout(150)
        await pg.locator(".toggle-chip").first.click()
        st = await pg.evaluate("() => [state.style.hideQuotes, getComputedStyle(document.querySelector('.toggle-chip')).backgroundColor]")
        print("toggle chip", st); ok &= st[0] is True
        await pg.locator(".settings").screenshot(path="out/chips.png")
        errs = [e for e in errors if "404" not in e]; print("errors", errs); ok &= not errs
        await b.close()
    print("ALL OK" if ok else "FAILED"); sys.exit(0 if ok else 1)
asyncio.run(main())
