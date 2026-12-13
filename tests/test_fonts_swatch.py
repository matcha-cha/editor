"""한국어 글꼴 목록 정리 + 문서 색 견본에서 비슷한 색 겹침 없애기"""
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
        await pg.evaluate(SETUP, [{"font": "Georgia, serif", "width": 560}, {}])
        await pg.evaluate("() => { render(); choose('type'); }")
        opts = await pg.evaluate("() => [...document.querySelectorAll('#controls select[data-key=font] option')].map(o => o.textContent)")
        check("new serif fonts listed", all(n in opts for n in ["리디바탕", "조선일보명조", "마루부리", "서울한강체", "이롭게바탕체"]), opts)
        st = await pg.evaluate("() => { const s = document.querySelector('#controls select[data-key=font]'); return [s.value, s.selectedOptions[0].parentElement.label, [...s.querySelectorAll('optgroup:not([label=\"예전에 고른 글꼴\"]) option')].some(o => /Georgia|Arial/.test(o.value))] }")
        check("Georgia/Arial gone, old pick still kept", st[0] == "Georgia, serif" and st[1] == "예전에 고른 글꼴" and not st[2], st)
        check("weights known", await pg.evaluate("() => [fontWeightsOf('MaruBuri, serif').length, fontWeightsOf('Presentation, sans-serif').length]") == [5, 9])
        check("@font-face for each new font", await pg.evaluate("async () => { const r = (await fontFaceRules()).map(r => r.family); return ['RIDIBatang','Chosunilbo_myungjo','MaruBuri','SeoulHangang','Iropke Batang'].every(f => r.includes(f)) }"))
        cols = await pg.evaluate("""() => { Object.assign(state.style, {color:'#20242c', background:'#fafafa', quoteColor:'#111111', parenColor:'#777777', accentColor:'#b5543a'});
            state.style.characters = [{id:'a',name:'a',color:'#416871'},{id:'b',name:'b',color:'#3b6e78'},{id:'c',name:'c',color:'#453d6b'},{id:'d',name:'d',color:'#6c6887'}];
            state.style.penText = '#b4442f'; state.style.penColor = '#f2d76b'; state.marks = []; syncPens(); return docColors() }""")
        check("near-duplicate swatches replaced, count kept", cols == ['#20242c','#fafafa','#111111','#777777','#b5543a','#f2d76b','#416871','#453d6b','#4f7d3a','#c0587e','#4a8fc0'], cols)
        errs = [e for e in errors if "404" not in e and "net::" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
