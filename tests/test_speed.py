"""긴 글(약 1만 2천 자, 서식 120개)에서 그리기 속도와 '손을 멈추면 그리기'가 제대로 되는지 확인"""
import asyncio, sys
from harness import *
R = []
def check(name, ok, info=""):
    R.append(ok); print(("PASS " if ok else "FAIL ") + name, info)
async def main():
    serve()
    async with async_playwright() as p:
        b, pg, errors = await open_page(p, width=1440, height=900)
        r = await pg.evaluate("""() => {
          let paras = [];
          for (let i = 0; i < 150; i++) paras.push(i % 5 == 0 ? `민호 | “대사 ${i}번째, 꽤 긴 대사가 이어집니다.”` : `문단 ${i}. 그는 느릿하게 눈을 깜빡였다. 창밖에는 비가 내리고 있었고(작은 괄호), 아무도 먼저 말하지 않았다.`);
          $('text').value = paras.join('\\n\\n'); $('text').oninput();
          state.marks = []; for (let i = 0; i < 120; i++) state.marks.push({start: i*90+5, end: i*90+25, kind: i%2 ? 'highlight' : 'bold', color: '#f2d76b', mode: 'full', opacity: 0.6});
          state.masks = []; for (let i = 0; i < 30; i++) state.masks.push({start: i*300+50, end: i*300+58, kind: 'blur'});
          render();
          let t = performance.now(); for (let i = 0; i < 3; i++) render(); let ms = (performance.now() - t) / 3;
          // 예전 방식(글자마다 범위 찾기)과 결과가 같은지 대조
          let segs = segments(), bad = 0, checked = 0;
          for (let sg of segs) {
            if (!sg.markKey) continue;
            for (let i = 0; i < sg.text.length; i++) {
              let at = sg.start + i;
              let mask = state.masks.find(m => m.start <= at && m.end > at)?.kind || '';
              let marks = JSON.stringify(state.marks.filter(m => m.start <= at && m.end > at));
              checked++;
              if (mask !== sg.mask || marks !== JSON.stringify(sg.marks)) bad++;
            }
          }
          return {chars: state.text.length, ms, bad, checked};
        }""")
        check("long text render is quick", r["ms"] < 400, r)
        check("same marks/masks as before", r["bad"] == 0 and r["checked"] > 8000, r)
        await pg.click("#text"); await pg.keyboard.press("Control+End")
        await pg.keyboard.type("새로 치는 글자", delay=20)
        await pg.wait_for_timeout(350)
        check("typed text appears after pause", await pg.evaluate("() => $('paper').textContent.includes('새로 치는 글자')"))
        await pg.keyboard.type("!!", delay=10); await pg.click("#paperFrame", position={"x": 3, "y": 3})
        check("blur draws right away", await pg.evaluate("() => $('paper').textContent.includes('새로 치는 글자!!')"))
        errs = [e for e in errors if "404" not in e]
        check("no JS errors", not errs, errs)
        await b.close()
    print(f"\n{sum(R)}/{len(R)} passed"); sys.exit(0 if all(R) else 1)
asyncio.run(main())
