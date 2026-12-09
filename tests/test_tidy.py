"""설정 칸 정돈: 묶음 접기·요약, 바뀐 설정 점·↺, 최근 바꾼 설정, ⌘K, 미리보기에서 바로 열기, 쉬운 이름"""
import asyncio, sys
from harness import *
from test_parity import SETUP
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=1000)
        await pg.evaluate(SETUP, [{"font": "Pretendard, sans-serif", "width": 560}, {}])
        await pg.evaluate("() => { $('text').value = state.text = '민호 | “그냥.”\\n\\n짧은 대답이었다.'; detectSpeakers(); state.style.title = '비 오는 오후'; state.style.creditBook = '책'; render(); choose('paragraph'); }")
        await pg.wait_for_timeout(200)
        # 모든 묶음에 머리줄
        heads = await pg.evaluate("() => [...document.querySelectorAll('#controls > .group')].map(g => !!g.querySelector(':scope > h3.group-head'))")
        check("every block has a numbered head (paragraph tab)", heads and all(heads), heads)
        # 접기 + 요약 + 기억
        await pg.evaluate("() => choose('type')")
        h = pg.locator("#controls > .group > h3").nth(1)
        await h.click(); await pg.wait_for_timeout(100)
        st = await pg.evaluate("() => { const g = document.querySelectorAll('#controls > .group')[1]; return [g.classList.contains('collapsed'), g.querySelector('.group-sum').textContent, getComputedStyle(g.querySelector('.field')).display] }")
        check("group collapses with value summary", st[0] and "100" in st[1] and st[2] == "none", st)
        await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate("() => choose('type')")
        check("collapsed state remembered", await pg.evaluate("() => document.querySelectorAll('#controls > .group')[1].classList.contains('collapsed')"))
        # 찾기로 접힌 칸 열기 + 예전 이름으로 찾기
        await pg.fill("#settingSearch", "괄호"); await pg.wait_for_timeout(100)
        await pg.press("#settingSearch", "Enter"); await pg.wait_for_timeout(300)
        check("search opens a collapsed group", await pg.evaluate("() => !document.querySelectorAll('#controls > .group')[1].classList.contains('collapsed')"))
        await pg.fill("#settingSearch", "행간"); await pg.wait_for_timeout(100)
        first = await pg.evaluate("() => searchHits[0]?.text")
        check("old name '행간' finds '줄 간격'", first == "줄 간격", first)
        await pg.press("#settingSearch", "Escape")
        # 바뀐 설정
        await pg.evaluate("() => { change('size', 30); }"); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [document.querySelector('#controls input[type=range][data-key=size]').closest('.field').classList.contains('is-changed'), document.querySelector('#nav [data-tab=type]').classList.contains('has-changes'), $('changedCount').hidden, $('changedCount').textContent, document.querySelector('#nav [data-tab=paragraph]').classList.contains('has-changes')]")
        check("changed row, tile dot and count", st[0] and st[1] and not st[2] and "2" in st[3] and not st[4], st)
        f = pg.locator("#controls .field:has(input[data-key=size])")
        await f.hover(); await pg.wait_for_timeout(80)
        await f.locator(".row-reset").click(); await pg.wait_for_timeout(150)
        st = await pg.evaluate("() => [state.style.size, defaults.size, $('changedCount').textContent, state.style.font]")
        check("↺ resets just that value (font stays)", st[0] == st[1] and "1" in st[2] and "Pretendard" in st[3], st)
        await pg.keyboard.press("Control+z"); await pg.wait_for_timeout(150)
        check("↺ can be undone", await pg.evaluate("() => state.style.size") == 30)
        # 최근 바꾼 설정 + Ctrl+K
        await pg.mouse.click(700, 900)
        await pg.keyboard.press("Control+k"); await pg.wait_for_timeout(250)
        st = await pg.evaluate("() => [document.activeElement.id, !$('searchResults').hidden, $('searchResults').innerText]")
        check("Ctrl+K focuses search and lists recent settings", st[0] == "settingSearch" and st[1] and "최근 바꾼 설정" in st[2] and "크기" in st[2], st)
        await pg.keyboard.press("Escape")
        # 더 보기 기억
        await pg.locator("#controls details.more-group > summary").click(); await pg.wait_for_timeout(80)
        await pg.reload(); await pg.wait_for_timeout(500)
        await pg.evaluate("() => choose('type')")
        check("'더 보기' open state remembered", await pg.evaluate("() => document.querySelector('#controls details.more-group').open"))
        # 미리보기에서 바로 열기
        await pg.evaluate("() => choose('paragraph')")
        await pg.locator('#paper [data-pick="title"]').click(); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => [currentWhere(), document.querySelector('.picked-bar')?.innerText || '', !!document.querySelector('.found-flash')]")
        check("click title → design › title & credit, picked bar", st[0] == "design:text" and "제목" in st[1] and st[2], st)
        await pg.locator('#paper [data-pick="credit"]').click(); await pg.wait_for_timeout(300)
        check("click credit → credit group", await pg.evaluate("() => currentWhere() === 'design:text' && document.querySelector('.picked-bar').innerText.includes('출처')"))
        await pg.locator('#paper [data-pick="speaker"]').first.click(); await pg.wait_for_timeout(300)
        st = await pg.evaluate("() => [currentWhere(), document.querySelector('.picked-bar')?.innerText || '', !!document.querySelector('.char-card.char-picked')]")
        check("click speaker name → that character's card", st[0] == "people" and "민호" in st[1] and st[2], st)
        await pg.click('#nav [data-tab="type"]'); await pg.wait_for_timeout(150)
        check("choosing a tab clears the picked bar", await pg.evaluate("() => !document.querySelector('.picked-bar')"))
        # 저장 이미지는 그대로
        await pg.mouse.move(2, 2)
        prev = await preview_png(pg); exp, _ = await export_png(pg)
        same, frac, _ = diff(prev, exp)
        check("preview = export", same and frac is not None and frac < 0.01, frac)
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
