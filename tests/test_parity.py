import asyncio, sys
from harness import *

TEXT = """“……왜, 갑자기 그런 말을 해?”

그는 느릿하게 눈을 깜빡였다. 창밖에는 여전히 비가 내리고 있었고, 아무도 먼저 말하지 않았다. 오래된 시계 소리만 방 안을 채웠다.

민호 | “그냥.”

짧은 대답이었다. 하지만 이상하게도, 그 한마디가 오래도록 가슴에 남았다. English words mixed in, 123 numbers.

서연 | "Is it really fine?"
(정말 괜찮은 거야?)

마지막 문단. 끝."""

SCENARIOS = {
    "basic": {"font": "Pretendard, sans-serif", "title": "제목 테스트", "subtitle": "부제", "credit": "출처 — 어느 책", "pageLabel": "01"},
    "two_columns": {"font": "Pretendard, sans-serif", "columns": 2, "columnGap": 28},
    "vertical": {"font": "serif", "writing": "vertical", "verticalHeight": 360},
    "dropcap": {"font": "Pretendard, sans-serif", "bodyMode": "dropcap", "indent": 16, "align": "justify"},
    "speaker_box": {"font": "Pretendard, sans-serif", "speakerMode": "box"},
    "speaker_line": {"font": "Pretendard, sans-serif", "speakerMode": "line", "widthScale": 88},
    "dark_rounded": {"font": "serif", "background": "#202b3b", "color": "#e3e8ef", "border": 3, "radius": 24, "titleMode": "label", "title": "라벨"},
}

SETUP = """async ([style, extra]) => {
  state.text = %s;
  $('text').value = state.text;
  state.style = { ...clone(defaults), width: 640, ...style };
  state.marks = []; state.masks = []; state.photos = []; state.dividers = []; state.paraAssign = {}; state.pageBreaks = [];
  if (extra.marks) {
    state.marks = [
      { start: 40, end: 52, kind: 'highlight', color: '#f2d76b', opacity: 0.65, mode: 'hand' },
      { start: 60, end: 66, kind: 'bold' },
      { start: 70, end: 75, kind: 'underline' },
      { start: 80, end: 86, kind: 'highlight', color: '#9bd0ff', opacity: 0.8, mode: 'wave' },
    ];
    state.masks = [{ start: 100, end: 106, kind: 'cover' }, { start: 108, end: 112, kind: 'blur' }];
  }
  if (extra.photos) {
    let c = document.createElement('canvas'); c.width = 300; c.height = 200;
    let g = c.getContext('2d'); g.fillStyle = '#c55'; g.fillRect(0,0,300,200); g.fillStyle = '#35a'; g.fillRect(40,30,120,120);
    let blob = await new Promise(r => c.toBlob(r, 'image/png'));
    let ref = await storeMedia(blob);
    state.photos = [
      { id: 'p1', src: ref, aspect: 1.5, at: 1, align: 'wrap-left', width: 38, line: 'solid', border: 2, radius: 6, gap: 12, color: '#333333' },
      { id: 'p2', src: ref, aspect: 1.5, at: -1, align: 'center', width: 60, line: 'none', border: 2, radius: 0, gap: 12, color: '#333333' },
    ];
    state.dividers = [{ id: 'd1', at: 2, kind: 'diamond' }, { id: 'd2', at: 4, kind: 'dots' }, { id: 'd3', at: -1, kind: 'stars' }];
  }
  if (extra.avatar) {
    let c = document.createElement('canvas'); c.width = 64; c.height = 64;
    let g = c.getContext('2d'); g.fillStyle = '#7a5'; g.fillRect(0,0,64,64);
    let ref = await storeMedia(await new Promise(r => c.toBlob(r, 'image/png')));
    detectSpeakers();
    state.style.characters.forEach(ch => { ch.avatar = ref; ch.color = '#526e9e'; });
  }
  currentPage = 0;
  render(); panel();
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, 300));
  render();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { transform: $('paper').style.transform, w: $('paper').offsetWidth, h: $('paper').offsetHeight };
}""" % __import__("json").dumps(TEXT)


async def main():
    serve()
    only = sys.argv[1:] or None
    async with async_playwright() as p:
        b, pg, errors = await open_page(p)
        scen = dict(SCENARIOS)
        scen["marks_masks"] = ({"font": "Pretendard, sans-serif"}, {"marks": True})
        scen["photos_dividers"] = ({"font": "Pretendard, sans-serif"}, {"photos": True})
        scen["photos_2col"] = ({"font": "Pretendard, sans-serif", "columns": 2}, {"photos": True})
        scen["avatar_stack"] = ({"font": "Pretendard, sans-serif", "speakerMode": "stack"}, {"avatar": True})
        ok = True
        for name, cfg in scen.items():
            if only and name not in only:
                continue
            style, extra = cfg if isinstance(cfg, tuple) else (cfg, {})
            info = await pg.evaluate(SETUP, [style, extra])
            prev = await preview_png(pg)
            exp, failed = await export_png(pg)
            prev.save(f"out/{name}_preview.png")
            exp.save(f"out/{name}_export.png")
            same, frac, mean = diff(prev, exp)
            status = "OK " if same and frac < 0.01 else "BAD"
            if status == "BAD":
                ok = False
            print(f"{status} {name:16s} preview={prev.size} export={exp.size} differing={frac} mean={mean} fontsFailed={failed} {info['transform']}")
        errors[:] = [e for e in errors if "404" not in e]
        print("errors:", errors)
        await b.close()
        sys.exit(0 if ok and not errors else 1)


if __name__ == "__main__":
    asyncio.run(main())
