"""미리보기 더블클릭 → 원문 칸의 같은 자리(그 낱말 선택)"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
LONG = "\n\n".join(f"{i}번째 문단입니다. 비가 내리고 있었고 아무도 먼저 말하지 않았다." for i in range(1, 40)) + "\n\n마지막 문단의 가슴이라는 낱말."
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1600, height=900)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("(t) => { $('text').value = state.text = t; render(); }", LONG)
        await pg.wait_for_timeout(200)
        # 마지막 문단의 '가슴이라는'을 더블클릭
        box = await pg.evaluate("""() => { const sp = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('가슴')); sp.scrollIntoView({block:'center'}); const r = document.createRange(); const n = sp.firstChild; const i = n.nodeValue.indexOf('가슴'); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }""")
        await pg.mouse.dblclick(box[0], box[1]); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => { const t = $('text'); return [document.activeElement === t, t.value.slice(t.selectionStart, t.selectionEnd), t.scrollTop] }")
        check("jumps to source with the word selected", st[0] and st[1].startswith("가슴"), st)
        check("source box scrolled to it", st[2] > 200, st)
        await pg.wait_for_timeout(300)
        check("format popup not left open", await pg.evaluate("() => $('selectionPopup').classList.contains('hidden')"))
        # 이름표를 더블클릭하면 그 문단 첫 글자로
        await pg.evaluate("() => { $('text').value = state.text = '서술 문단.\\n\\n민호 | “그냥.”'; detectSpeakers(); state.style.speakerMode = 'stack'; render(); }")
        lab = pg.locator('#paper .speaker-label').first
        await lab.dblclick(); await pg.wait_for_timeout(250)
        st = await pg.evaluate("() => { const t = $('text'); return [document.activeElement === t, t.selectionStart, t.value.indexOf('“그냥')] }")
        check("name label → that paragraph", st[0] and st[1] == st[2], st)
        await b.close()
        # 휴대폰: 원문 탭으로 바꿔서 보여준다
        b, pg, errors = await open_page(p, width=390, height=844, mobile=True)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { $('text').value = state.text = '첫 문단입니다.\\n\\n둘째 문단의 바다.'; render(); choose('type'); }")
        box = await pg.evaluate("""() => { const sp = [...document.querySelectorAll('#paper [data-offset]')].find(s => s.textContent.includes('바다')); const r = document.createRange(); const n = sp.firstChild; const i = n.nodeValue.indexOf('바다'); r.setStart(n, i); r.setEnd(n, i + 1); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }""")
        await pg.mouse.dblclick(box[0], box[1]); await pg.wait_for_timeout(400)
        st = await pg.evaluate("() => { const t = $('text'); return [tab, t.value.slice(t.selectionStart, t.selectionEnd)] }")
        check("mobile: opens the source tab at that word", st[0] == "source" and st[1].startswith("바다"), st)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
