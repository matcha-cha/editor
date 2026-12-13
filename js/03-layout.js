/* cha EXCERPT EDITOR — 조판(미리보기와 저장 공용)·캔버스·테마·HTML 블록
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
/* ───────── 조판: 미리보기와 저장 이미지가 함께 쓰는 단일 조판 ─────────
   buildPage()는 실제 픽셀 크기로 한 페이지를 조판한다.
   미리보기는 이것을 화면에 맞게 축소해 보여주고, 저장은 같은 결과를 그대로 이미지로 바꾼다. */
/* 제목 디자인: 미리보기·저장·설정 칸의 견본이 모두 이 함수 하나로 그린다 */
function titleElement(s, text, mode) {
  let h = document.createElement("div"),
    al = mode === "novel" ? "center" : s.titleAlign || "left";
  h.textContent = text;
  h.style.cssText = "font-weight:bold;margin-bottom:1em;font-size:" + s.titleSize + "px;text-align:" + al;
  let st = h.style,
    fit = () => {
      st.width = "fit-content";
      st.maxWidth = "100%";
      st.marginLeft = al === "left" ? "0" : "auto";
      st.marginRight = al === "right" ? "0" : "auto";
    };
  if (mode === "line") st.borderBottom = "1px solid currentColor";
  else if (mode === "label") Object.assign(st, { border: "1px solid currentColor", padding: ".1em .5em" });
  else if (mode === "chapter") {
    // 장식: 제목 위에 '선 ◇ 선' 문양 (글꼴에 따라 모양이 바뀌지 않게 기호 대신 선과 마름모로 그림)
    h.textContent = "";
    let orn = document.createElement("div"),
      line = () => {
        let l = document.createElement("span");
        l.style.cssText = "width:1.7em;border-top:1px solid currentColor";
        return l;
      },
      dia = document.createElement("span"),
      dot = () => {
        let d = document.createElement("span");
        d.style.cssText = "width:.14em;height:.14em;border-radius:50%;background:currentColor";
        return d;
      };
    dia.style.cssText = "width:.36em;height:.36em;border:1px solid currentColor;transform:rotate(45deg);margin:0 .08em";
    orn.style.cssText = `display:flex;align-items:center;gap:.28em;margin-bottom:.45em;font-size:.8em;justify-content:${al === "left" ? "flex-start" : al === "right" ? "flex-end" : "center"}`;
    orn.append(line(), dot(), dia, dot(), line());
    h.append(orn, document.createTextNode(text));
  }
  else if (mode === "top") Object.assign(st, { borderTop: "1px solid currentColor", paddingTop: ".45em" });
  else if (mode === "rules") Object.assign(st, { borderTop: "1px solid currentColor", borderBottom: "1px solid currentColor", padding: ".35em 0" });
  else if (mode === "thick") Object.assign(st, { borderTop: ".14em solid currentColor", paddingTop: ".4em" });
  else if (mode === "bar")
    Object.assign(st, {
      paddingBottom: ".5em",
      backgroundImage: "linear-gradient(currentColor,currentColor)",
      backgroundRepeat: "no-repeat",
      backgroundSize: "1.4em .1em",
      backgroundPosition: al + " bottom",
    });
  else if (mode === "side") {
    if (al === "center") fit();
    Object.assign(st, al === "right" ? { borderRight: ".16em solid currentColor", paddingRight: ".45em" } : { borderLeft: ".16em solid currentColor", paddingLeft: ".45em" });
  } else if (mode === "band") {
    fit();
    Object.assign(st, { background: s.color, color: s.background, padding: ".15em .5em" });
  } else if (mode === "flank") {
    h.textContent = "";
    Object.assign(st, { display: "flex", alignItems: "center", gap: ".5em" });
    let rule = () => {
        let r = document.createElement("span");
        r.style.cssText = "flex:1 1 0;min-width:1em;border-top:1px solid currentColor";
        return r;
      },
      t = document.createElement("span");
    t.textContent = text;
    if (al !== "left") h.append(rule());
    h.append(t);
    if (al !== "right") h.append(rule());
  } else if (mode === "marker") {
    h.textContent = "";
    let t = document.createElement("span");
    t.textContent = text;
    let c = s.penColor || defaults.penColor;
    t.style.cssText = `background:linear-gradient(transparent 58%, ${c}b3 58%);padding:0 .1em;-webkit-box-decoration-break:clone;box-decoration-break:clone`;
    h.append(t);
  } else if (mode === "spaced") {
    // 모서리 꺾쇠: 제목 둘레 네 모서리에만 ㄱ자 선 (예전 '자간 넓게' 자리)
    fit();
    let L = ".7em",
      w = "1px",
      g = "linear-gradient(currentColor,currentColor)",
      corners = [
        ["left top", L, w], ["left top", w, L],
        ["right top", L, w], ["right top", w, L],
        ["left bottom", L, w], ["left bottom", w, L],
        ["right bottom", L, w], ["right bottom", w, L],
      ];
    Object.assign(st, {
      padding: ".35em .75em",
      backgroundImage: corners.map(() => g).join(","),
      backgroundPosition: corners.map((c) => c[0]).join(","),
      backgroundSize: corners.map((c) => c[1] + " " + c[2]).join(","),
      backgroundRepeat: "no-repeat",
    });
  }
  return h;
}
function paraTotal() {
  return state.text.split(/\n\n+/).length;
}
/* 글꼴마다 실제로 있는 굵기 (없는 굵기를 고르면 브라우저가 가장 가까운 것을 쓴다) */
const wRange = (a, b) => Array.from({ length: (b - a) / 100 + 1 }, (_, i) => a + i * 100);
const FONT_WEIGHTS = {
  "KoPubWorld Batang": [300, 400, 700],
  "KoPubWorld Dotum": [300, 400, 700],
  "Noto Serif KR": wRange(200, 900),
  "Nanum Myeongjo": [400, 700, 800],
  "Gowun Batang": [400, 700],
  Pretendard: wRange(100, 900),
  "Noto Sans KR": wRange(100, 900),
  "Nanum Gothic": [400, 700, 800],
  "Gowun Dodum": [400],
  Presentation: wRange(100, 900),
  RIDIBatang: [400],
  Chosunilbo_myungjo: [400],
  MaruBuri: [200, 300, 400, 600, 700],
  SeoulHangang: [400],
  "Iropke Batang": [400],
  "BIZ UDPGothic": [400, 700],
  "BIZ UDPMincho": [400, 700],
  Caveat: wRange(400, 700),
  Cinzel: wRange(400, 900),
  "Cormorant Garamond": wRange(300, 700),
  "Crimson Pro": wRange(200, 900),
  "DM Sans": wRange(100, 900),
  "EB Garamond": wRange(400, 800),
  "IBM Plex Mono": wRange(100, 700),
  "IBM Plex Sans": wRange(100, 700),
  Inter: wRange(100, 900),
  "Klee One": [400, 600],
  "Libre Baskerville": wRange(400, 700),
  Lora: wRange(400, 700),
  "M PLUS 1p": [100, 300, 400, 500, 700, 800, 900],
  "M PLUS Rounded 1c": [100, 300, 400, 500, 700, 800, 900],
  "Noto Sans JP": wRange(100, 900),
  "Noto Serif JP": wRange(200, 900),
  "Playfair Display": wRange(400, 900),
  "Shippori Mincho": wRange(400, 800),
  "Source Serif 4": wRange(200, 900),
  "Space Mono": [400, 700],
  Spectral: wRange(200, 800),
  "Work Sans": wRange(100, 900),
  Yomogi: [400],
  "Zen Kaku Gothic New": [300, 400, 500, 700, 900],
  "Zen Maru Gothic": [300, 400, 500, 700, 900],
  "Zen Old Mincho": [400, 500, 600, 700, 900],
};
function fontWeightsOf(stack) {
  let name = String(stack || "")
    .split(",")[0]
    .trim()
    .replace(/^["']|["']$/g, "");
  return FONT_WEIGHTS[name] || [400, 700];
}
// 본문 굵기: 예전 '굵게' 켜기는 700으로 읽는다
function bodyWeight(s) {
  let w = Math.round((+s.weight || 400) / 100) * 100;
  w = Math.max(100, Math.min(900, w));
  return s.bold ? Math.max(700, w) : w;
}
function googleFontURL(name) {
  let w = FONT_WEIGHTS[name],
    fam = encodeURIComponent(name).replace(/%20/g, "+");
  return "https://fonts.googleapis.com/css2?family=" + fam + (w && w.length > 1 ? ":wght@" + w.join(";") : "") + "&display=swap";
}
function ensureFontLink(v) {
  let name = String(v || "").split('"')[1];
  if (!name || !Object.values(foreignFonts).flat().includes(name) || document.getElementById("foreign-" + name)) return;
  let link = document.createElement("link");
  link.id = "foreign-" + name;
  link.rel = "stylesheet";
  link.href = googleFontURL(name);
  link.onload = () => document.fonts.ready.then(render);
  document.head.append(link);
}
/* ───────── 언어별 글꼴 ─────────
   영어 글꼴은 영문자에만, 일본어 글꼴은 가나·한자에만 쓰고, 한글·숫자·기호는 한국어 글꼴로 그린다.
   구글 글꼴의 @font-face를 '별칭 이름 + 그 언어 글자 범위'로 다시 선언해서, 미리보기와 저장 이미지가 똑같이 나뉘게 한다. */
const LANG_RANGES = {
  en: [[0x41, 0x5a], [0x61, 0x7a], [0xaa, 0xaa], [0xb5, 0xb5], [0xba, 0xba], [0xc0, 0xd6], [0xd8, 0xf6], [0xf8, 0x24f], [0x1e00, 0x1eff]],
  jp: [[0x3005, 0x3006], [0x3041, 0x30ff], [0x31f0, 0x31ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xf900, 0xfaff], [0xff66, 0xff9f]],
};
const langAlias = (name, lang) => `${name} ·${lang}`;
// 예전 방식('"외국 글꼴", 한국어 글꼴' 한 줄)으로 저장된 설정도 그대로 읽는다
function langFonts(s) {
  let en = s.fontEn || "",
    jp = s.fontJp || "",
    base = s.font || "serif";
  if (!en && !jp) {
    let m = /^"([^"]+)",\s*(.+)$/.exec(base);
    if (m && foreignFonts.en.includes(m[1])) (en = m[1]), (base = m[2]);
    else if (m && foreignFonts.jp.includes(m[1]) && s.writing !== "vertical") (jp = m[1]), (base = m[2]);
  }
  return { en, jp, base };
}
function fontStack(s) {
  let { en, jp, base } = langFonts(s);
  ensureLangFont(en, "en");
  ensureLangFont(jp, "jp");
  return [en && `"${langAlias(en, "en")}"`, jp && `"${langAlias(jp, "jp")}"`, base].filter(Boolean).join(", ");
}
function parseUnicodeRange(text) {
  if (!text) return [[0, 0x10ffff]];
  return text.split(",").flatMap((part) => {
    let m = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part.trim());
    if (!m) return [];
    if (m[1].includes("?")) return [[parseInt(m[1].replace(/\?/g, "0"), 16), parseInt(m[1].replace(/\?/g, "f"), 16)]];
    let a = parseInt(m[1], 16);
    return [[a, m[2] ? parseInt(m[2], 16) : a]];
  });
}
function intersectRanges(a, b) {
  let out = [];
  for (let [x1, x2] of a) for (let [y1, y2] of b) if (Math.max(x1, y1) <= Math.min(x2, y2)) out.push([Math.max(x1, y1), Math.min(x2, y2)]);
  return out;
}
const langFontState = new Map();
function ensureLangFont(name, lang) {
  let key = lang + ":" + name;
  if (!name || langFontState.has(key) || !foreignFonts[lang]?.includes(name)) return;
  langFontState.set(key, "loading");
  let url = googleFontURL(name);
  fetch(url)
    .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
    .then((css) => {
      let rules = [];
      for (let m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
        let body = m[1],
          range = /unicode-range\s*:\s*([^;]+)/i.exec(body)?.[1],
          keep = intersectRanges(parseUnicodeRange(range), LANG_RANGES[lang]);
        if (!keep.length) continue;
        let ur = keep.map(([a, b]) => "U+" + a.toString(16) + (b > a ? "-" + b.toString(16) : "")).join(", ");
        body = body.replace(/font-family\s*:[^;]+;?/i, "").replace(/unicode-range\s*:[^;]+;?/i, "");
        rules.push(`@font-face{font-family:"${langAlias(name, lang)}";${body.trim()}${/;\s*$/.test(body.trim()) ? "" : ";"}unicode-range:${ur};}`);
      }
      let el = $("lang-fonts");
      if (!el) {
        el = document.createElement("style");
        el.id = "lang-fonts";
        document.head.append(el);
      }
      el.textContent += rules.join("\n") + "\n";
      langFontState.set(key, "ready");
      render();
      document.fonts?.ready.then(render);
    })
    .catch(() => langFontState.set(key, "failed"));
}
// 배경색 위에서 잘 읽히는 글자색 (흰색 또는 거의 검정)
function readableOn(hex) {
  let m = /^#?([0-9a-f]{6})/i.exec(hex || "");
  if (!m) return "#fff";
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  let L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.06 ? "#fff" : "#161616";
}
/* 같은 자리(문단 앞 또는 맨 아래)에 놓인 구분선·사진·HTML의 순서: order가 있으면 그 순서, 없으면 구분선 → 사진 → HTML */
function objectsAt(idx) {
  let total = paraTotal(),
    here = (at) => (idx < 0 ? at < 0 || at >= total : at === idx),
    list = [
      ...dividerList().map((o) => ({ kind: "divider", o, base: 0 })),
      ...photoList().map((o) => ({ kind: "photo", o, base: 1 })),
      ...htmlList().map((o) => ({ kind: "html", o, base: 2 })),
    ].filter((x) => here(x.o.at));
  return list.map((x, i) => ({ ...x, i })).sort((a, b) => (a.o.order ?? a.base) - (b.o.order ?? b.base) || a.base - b.base || a.i - b.i);
}
// 미리보기에서 누르면 그 설정이 열리는 곳 표시 (저장 이미지에는 영향 없음 — 속성만 붙인다)
function pickable(el, kind, hint) {
  el.dataset.pick = kind;
  el.dataset.pickHint = hint;
}
function buildPage(root, { page = currentPage, interactive = false, natural = false } = {}) {
  const s = state.style,
    total = paraTotal(),
    bounds = pageRanges()[page] || [0, total],
    isLastPage = bounds[1] >= total,
    fixedH = natural ? 0 : pageHeight();
  if (natural) root.dataset.natural = "1";
  root.className = "paper";
  root.setAttribute("lang", "ko");
  delete root.dataset.art;
  delete root.dataset.natural;
  root.style.cssText = "";
  Object.assign(root.style, {
    width: s.width + "px",
    padding: `${s.top}px ${s.padding}px ${s.bottom}px`,
    fontFamily: fontStack(s),
    fontSize: s.size + "px",
    lineHeight: s.line,
    letterSpacing: s.spacing + "px",
    wordSpacing: s.word + "px",
    color: s.color,
    background: s.background,
    border: s.border ? `${s.border}px solid ${s.color}` : "0",
    borderRadius: s.radius + "px",
    fontWeight: String(bodyWeight(s)),
    fontStyle: s.italic ? "italic" : "normal",
    textAlign: s.align,
    // 단어 단위: 한국어도 띄어쓰기에서만 줄을 바꾼다 (한 줄보다 긴 낱말은 그래도 잘림)
    wordBreak: s.wordBreak === "word" ? "keep-all" : "",
  });
  if (fixedH) {
    // SNS 비율 캔버스: 높이 고정, 글은 위/가운데/아래 정렬
    Object.assign(root.style, {
      height: fixedH + "px",
      display: "flex",
      flexDirection: "column",
      justifyContent: { top: "flex-start", bottom: "flex-end" }[s.valign] || "center",
      overflow: "hidden",
    });
  }
  root.replaceChildren();
  let bgSrc = s.bgImage ? mediaSrc(s.bgImage) : "";
  if (bgSrc) {
    // 배경 사진: 페이지 전체(글 아래) 또는 한쪽 칸/띠. 칸/띠일 때는 그만큼 글 영역 여백을 넓혀 글이 옆(위·아래)에 놓이게 한다
    let area = s.bgArea || "full",
      bg = document.createElement("div"),
      im = document.createElement("img");
    bg.className = "page-bg";
    im.src = bgSrc;
    im.alt = "";
    im.style.objectFit = s.bgFit === "contain" ? "contain" : "cover";
    im.style.objectPosition = s.bgPos || "center";
    bg.append(im);
    if (area === "full") {
      let dim = document.createElement("div");
      dim.className = "page-bg-dim";
      dim.style.background = s.bgDimColor || s.background;
      dim.style.opacity = (s.bgDim ?? 45) / 100;
      bg.append(dim);
    } else {
      let side = area === "left" || area === "right",
        size = side ? Math.round((s.width * (s.bgSize ?? 45)) / 100) : Math.round(+s.bgHeight || 320),
        cap = area[0].toUpperCase() + area.slice(1);
      Object.assign(im.style, { position: "absolute", [area]: "0", [side ? "top" : "left"]: "0", [side ? "width" : "height"]: size + "px", [side ? "height" : "width"]: "100%" });
      root.style["padding" + cap] = size + (side ? s.padding : s[area === "top" ? "top" : "bottom"]) + "px";
      if ((s.bgSizeMode || "auto") === "auto") {
        // 자동: 글 영역은 원래 폭 그대로 두고, 사진을 원래 비율대로 옆(또는 위·아래)에 붙인다 → 크기는 조판 뒤 fitIllustration에서
        root.dataset.art = area;
        root.style["padding" + cap] = (side ? s.padding : s[area === "top" ? "top" : "bottom"]) + "px";
        im.onload = () => {
          if (!root.isConnected) return;
          fitIllustration(root);
          if (root.id === "paper") layoutPreview();
        };
      }
    }
    root.append(bg);
    if (interactive && area !== "full") {
      let h = document.createElement("div");
      h.className = "art-handle " + (area === "left" || area === "right" ? "vertical" : "horizontal");
      h.title = T("끌어서 사진·글 비율 바꾸기");
      h.onpointerdown = (e) => startArtResize(e, root, area);
      root.append(h);
    }
  }
  let wrapper = document.createElement("div");
  wrapper.className = "typeset-wrapper";
  if (fixedH) wrapper.style.flex = "none";
  wrapper.style.width = 10000 / s.widthScale + "%";
  wrapper.style.transform = `scaleX(${s.widthScale / 100})`;
  wrapper.style.transformOrigin = "left top";
  if (s.title) {
    let h = titleElement(s, s.title, s.titleMode);
    if (interactive) pickable(h, "title", T("제목 · 눌러서 바꾸기"));
    wrapper.append(h);
    if (s.subtitle) {
      let sub = document.createElement("div");
      sub.textContent = s.subtitle;
      sub.style.cssText = "font-size:.8em;margin-bottom:1em;text-align:" + s.titleAlign;
      if (interactive) pickable(sub, "title", T("부제목 · 눌러서 바꾸기"));
      wrapper.append(sub);
    }
  }
  let body = document.createElement("div");
  body.className = "typeset-body";
  if (s.writing === "vertical") {
    // overflow는 보이게 둔다: 잘라내면 문단 도구막대·사진이 잘린다. 넘치는 폭은 fitVertical이 페이지를 넓혀 해결
    body.style.cssText = "writing-mode:vertical-rl;text-orientation:mixed;height:" + s.verticalHeight + "px;width:100%";
    root.classList.add("vmode");
  } else if (+s.columns === 2) {
    body.style.columnCount = "2";
    body.style.columnGap = (Math.min(s.columnGap ?? 32, Math.max(0, (s.width - 2 * s.padding) / 2)) * 100) / s.widthScale + "px";
  }
  wrapper.append(body);
  let para = document.createElement("p"),
    pi = 0;
  function addPara() {
    let idx = pi++;
    if (idx < bounds[0] || idx >= bounds[1]) {
      para = document.createElement("p");
      return;
    }
    if (idx === bounds[0] && s.bodyMode !== "normal") para.classList.add(s.bodyMode);
    let speaker = speakerAt(idx),
      // 대본형은 가로쓰기에서만 (세로쓰기면 이름 위 / 대사 아래로)
      mode = s.speakerMode === "script" && s.writing === "vertical" ? "stack" : s.speakerMode;
    if (speaker && mode === "bubble") {
      // 메신저 말풍선: 대사 글자를 말풍선 안으로 옮기고 인물별로 왼쪽/오른쪽에 붙인다
      let bubble = document.createElement("span");
      bubble.className = "bubble";
      bubble.style.background = speaker.color + "1f";
      bubble.style.borderColor = speaker.color + "66";
      bubble.append(...para.childNodes);
      para.append(bubble);
      para.classList.add("dialogue-bubble", "side-" + (speaker.side === "right" ? "right" : "left"));
      para.dataset.speaker = speaker.id;
    }
    if (speaker && mode !== "color") {
      let label = document.createElement("span");
      label.className = "speaker-label" + (["stack", "line", "box", "bubble"].includes(mode) ? " block" : "") + (mode === "tag" ? " tag" : mode === "script" ? " script-name" : "");
      label.style.color = speaker.nameColor || speaker.color;
      if (mode === "tag") {
        // 이름표: 인물 색으로 채운 작은 표, 글자는 잘 보이는 흰색/검정
        let bg = speaker.nameColor || speaker.color;
        label.style.background = bg;
        label.style.color = readableOn(bg);
      }
      label.style.fontSize = textPx("speakerPx") + "px";
      if (interactive) {
        pickable(label, "speaker", T`${speaker.name} · 눌러서 인물 설정`);
        label.dataset.char = speaker.id;
      }
      if (speaker.avatar && !speaker.avatarHidden) {
        let im = document.createElement("img");
        im.src = mediaSrc(speaker.avatar);
        im.alt = "";
        im.className = "speaker-avatar";
        im.style.borderRadius = avatarRadius(speaker);
        label.append(im);
      }
      label.append(document.createTextNode(speaker.name));
      // 보조 이름: 이름 옆에 작게 (대본형은 이름 아래)
      if (speaker.sub) {
        let sub = document.createElement("small");
        sub.className = "speaker-sub";
        sub.textContent = speaker.sub;
        sub.style.cssText = "font-size:.68em;font-weight:400;opacity:.75;letter-spacing:0;" + (mode === "script" ? "display:block;margin:.15em 0 0" : "margin-inline-start:.45em");
        label.append(sub);
      }
      if (mode === "inline") label.append(document.createTextNode("  ·  "));
      para.prepend(label);
      if (mode === "script") para.classList.add("dialogue-script");
      if (["line", "box"].includes(mode)) {
        para.classList.add("dialogue-" + mode);
        para.style.color = speaker.color;
      }
    }
    para.dataset.paraIndex = idx;
    if (interactive) addParaTools(para, idx);
    para.style.marginBottom = s.paragraph + "px";
    // 들여쓰기는 지문에만: 화자가 붙었거나 따옴표로 시작하는 대사 문단은 들여 쓰지 않는다
    let firstChar = (para.textContent || "").trimStart()[0] || "";
    para.style.textIndent = speaker || /^[“"「『‘'（(]/.test(firstChar) ? "0px" : s.indent + "px";
    // 대사 문단(화자가 붙었거나 따옴표로 시작): 대사 들여쓰기로 서술보다 안쪽에
    if (speaker || /^[“"「『‘']/.test(firstChar)) {
      para.classList.add("is-dialogue");
      if (+s.dialogueIndent) para.style.marginInlineStart = +s.dialogueIndent + "px";
    }
    for (let { kind, o } of objectsAt(idx)) {
      if (o.tail && idx === bounds[0] && idx > 0) continue; // 앞 장 맨 아래 자리
      if (kind === "divider") {
        let prev = body.lastElementChild;
        if (prev?.tagName === "P") prev.style.marginBottom = "0";
        body.append(dividerNode(o, interactive));
      } else body.append(kind === "photo" ? photoNode(o, interactive) : htmlNode(o, interactive));
    }
    body.append(para);
    para = document.createElement("p");
  }
  segments(interactive).forEach((seg) => {
    let parts = seg.text.split(/(\n\n+)/);
    parts.forEach((part) => {
      if (/^\n\n+$/.test(part)) {
        addPara();
      } else if (part) {
        // 세로쓰기 + '숫자 가로로 묶기'면 두세 자리 숫자를 따로 떼어 가로로 세운다
        let pieces = s.writing === "vertical" && s.tcy ? part.split(/(\d+)/).filter(Boolean) : [part],
          at = seg.start;
        for (let piece of pieces) {
          addSpan(piece, at, /^\d{2,3}$/.test(piece) && pieces.length > 0 && s.writing === "vertical" && s.tcy);
          at += piece.length;
        }
      }
    });
    function addSpan(part, offset, tcy) {
      {
        let span = document.createElement("span");
        span.style.color = seg.color;
        let px = seg.dialogue ? textPx("dialoguePx") : s.size;
        if (seg.paren && (s.parenSize ?? 100) !== 100) px = (px * s.parenSize) / 100;
        if (seg.dialogue || px !== s.size) span.style.fontSize = px + "px";
        span.textContent = part;
        span.dataset.offset = offset;
        if (tcy) span.classList.add("tcy");
        if (seg.picked) span.classList.add("font-picked");
        if (seg.mask) span.classList.add(seg.mask === "blur" ? "masked" : "covered");
        for (let m of seg.marks || []) {
          if (m.kind === "font") {
            span.style.fontFamily = m.font;
            ensureFontLink(m.font);
          }
          if (m.kind === "bold") span.style.fontWeight = String(Math.min(900, bodyWeight(s) + 300));
          if (m.kind === "italic") span.style.fontStyle = "italic";
          if (m.kind === "underline") span.style.textDecoration = "underline";
          if (m.kind === "strike") span.style.textDecoration = "line-through";
          if (m.kind === "dot") span.classList.add("mark-dot");
          if (m.kind === "color") span.style.color = m.color;
          if (m.kind === "accent") span.style.color = s.accentColor || defaults.accentColor;
          if (m.kind === "highlight") {
            span.classList.add("highlight-" + m.mode);
            span.style.setProperty(
              "--mark",
              m.color +
                Math.round(m.opacity * 255)
                  .toString(16)
                  .padStart(2, "0"),
            );
            if (m.mode === "wave") span.style.backgroundImage = waveImage(m.color, m.opacity);
          }
        }
        para.append(span);
      }
    }
  });
  if (para.childNodes.length || !body.childNodes.length) addPara();
  if (body.lastElementChild) body.lastElementChild.style.marginBottom = "0";
  if (!isLastPage) {
    // 이 장 맨 아래 자리(다음 장 첫 문단 앞이지만 이 장에 그린다)
    for (let { kind, o } of objectsAt(bounds[1]).filter((x) => x.o.tail)) {
      if (kind === "divider") (s.columns > 1 ? wrapper : body).append(dividerNode(o, interactive));
      else body.append(kind === "photo" ? photoNode(o, interactive) : htmlNode(o, interactive));
    }
  }
  if (isLastPage) {
    // 맨 아래 묶음도 정한 순서대로 (2단이면 구분선은 단 밖 아래에)
    for (let { kind, o } of objectsAt(-1)) {
      if (kind === "divider") (s.columns > 1 ? wrapper : body).append(dividerNode(o, interactive));
      else body.append(kind === "photo" ? photoNode(o, interactive) : htmlNode(o, interactive));
    }
  }
  let credit = creditText();
  if (credit) {
    let c = document.createElement("div");
    c.textContent = (s.creditMode === "quote" && !credit.startsWith("—") ? "— " : "") + credit;
    c.style.cssText = "font-size:" + s.creditSize + "px;text-align:" + (s.creditMode === "center" ? "center" : "right") + ";margin-top:1.5em";
    if (s.creditMode === "line") c.style.borderTop = "1px solid currentColor";
    if (s.creditMode === "label") c.style.border = "1px solid currentColor";
    if (interactive) pickable(c, "credit", T("출처 · 눌러서 바꾸기"));
    wrapper.append(c);
  }
  if (s.pageLabel) {
    let n = document.createElement("div");
    n.textContent = s.pageLabel;
    n.style.cssText = "text-align:" + s.pageAlign + ";font-size:.7em;margin-top:1em";
    if (interactive) pickable(n, "page", T("페이지 번호 · 눌러서 바꾸기"));
    wrapper.append(n);
  }
  // 말풍선: 같은 사람이 이어서 말하면 이름은 첫 말풍선에만, 말풍선끼리는 가깝게 (메신저처럼)
  for (let p of wrapper.querySelectorAll("p.dialogue-bubble[data-speaker]")) {
    let prev = p.previousElementSibling;
    if (!prev?.matches("p.dialogue-bubble[data-speaker]") || prev.dataset.speaker !== p.dataset.speaker) continue;
    p.querySelector(":scope > .speaker-label")?.remove();
    p.classList.add("bubble-cont");
    prev.style.marginBottom = Math.min(s.paragraph, 6) + "px";
  }
  // 대사 앞뒤 간격: 서술과 대사가 바뀌는 곳에만 여백을 더한다 (대사끼리는 원래 문단 간격)
  if (+s.dialogueGap)
    for (let p of wrapper.querySelectorAll("p[data-para-index]")) {
      let next = p.nextElementSibling;
      if (next?.matches("p[data-para-index]") && p.classList.contains("is-dialogue") !== next.classList.contains("is-dialogue"))
        p.style.marginBottom = s.paragraph + +s.dialogueGap + "px";
    }
  root.append(wrapper);
  if (s.watermark?.trim()) {
    let m = document.createElement("div");
    m.className = "page-mark";
    m.textContent = s.watermark.trim();
    m.style.cssText = `bottom:${Math.max(8, Math.round(s.bottom / 3))}px;font-size:${Math.max(9, Math.round(s.size * 0.55))}px;text-align:${s.markPos || "right"};left:${s.padding}px;right:${s.padding}px`;
    root.append(m);
  }
  return root;
}

/* ───────── 캔버스 비율 · 출처 양식 · 배경 ───────── */
let splitMode = "height",
  splitHeight = 1350,
  splitChars = 700;
function pageHeight() {
  let r = state.style.ratio;
  if (!r || r === "auto") return 0;
  if (r === "custom") return Math.max(100, Math.round(+state.style.canvasHeight || 0));
  let [a, b] = r.split(":").map(Number);
  return a && b ? Math.round((state.style.width * b) / a) : 0;
}
function creditText() {
  const s = state.style,
    book = s.creditBook?.trim(),
    author = s.creditAuthor?.trim(),
    pub = s.creditPublisher?.trim(),
    page = s.creditPage?.trim();
  if (!book && !author && !pub && !page) return s.credit;
  let b = book ? "『" + book + "』" : "";
  if (s.creditFormat === "author")
    return [author, b + (pub ? "(" + pub + ")" : ""), page ? page.replace(/^p\.?\s*/i, "") + "쪽" : ""].filter(Boolean).join(", ");
  if (s.creditFormat === "short") return "— " + [author, b].filter(Boolean).join(", ");
  return [b, author, pub, page ? "p." + page.replace(/^p\.?\s*/i, "") : ""].filter(Boolean).join(", ");
}
function colorsPanel() {
  const s = state.style;
  detectSpeakers();
  return (
    T('<div class="group"><h3>글</h3>') +
    color("color", T("본문(지문)")) +
    color("quoteColor", T("대사 기본") + help(T("인물을 지정하지 않은 따옴표 대사의 색이에요.")), s.color, true) +
    color("parenColor", T("괄호 안") + help(T("괄호 ( ) 안 글자의 색이에요.")), s.color, true) +
    "</div>" +
    T('<p class="hint">배경색과 배경 사진은 디자인 → 배경에서 바꿔요.</p>') +
    T('<p class="hint">인물별 이름·대사 색은 인물 탭에서 바꿔요.</p>') +
    T('<p class="hint">형광펜·부분 글자색은 글자 탭의 부분 서식에 있어요. 거기서도 이 문서 색 견본을 쓸 수 있어요.</p>')
  );
}
function backgroundPanel() {
  const s = state.style,
    area = s.bgArea || "full";
  return (
    T('<div class="group"><h3>사진 칸 · 배경 사진') + oldName("삽화 칸") +
    help(T("소설 삽화처럼 페이지 한쪽을 사진으로 꽉 채우고 글을 반대쪽에 두거나, 페이지 전체 배경으로 깔아요.")) +
    "</h3>" +
    (s.bgImage ? `<div class="bg-thumb"><img src="${esc(mediaSrc(s.bgImage))}" alt=""></div>` : T('<p class="hint">사진을 페이지 전체에 깔거나, 한쪽 칸에 두고 글을 옆에 놓을 수 있어요.</p>')) +
    T('<label>사진 고르기 <input id="bgUpload" type="file" accept="image/*"></label>') +
    (s.bgImage
      ? select("bgArea", T("놓는 곳"), [
          ["left", T("왼쪽 삽화 칸 · 글은 오른쪽")],
          ["right", T("오른쪽 삽화 칸 · 글은 왼쪽")],
          ["top", T("위쪽 띠 · 글은 아래")],
          ["bottom", T("아래쪽 띠 · 글은 위")],
          ["full", T("페이지 전체 배경 (글 아래)")],
        ]) +

        (area !== "full"
          ? field(
              T("칸 크기"),
              (s.bgSizeMode || "auto") === "auto"
                ? T('<span class="art-mode">자동 · 사진 원래 비율</span>')
                : T`<span class="art-mode">직접 · ${area === "left" || area === "right" ? T("사진 ") + Math.round(s.bgSize ?? 45) + "%" : T("띠 ") + Math.round(s.bgHeight) + "px"}</span><button type="button" id="artAuto" class="mini-btn">자동으로 되돌리기</button>`,
            ) +
            T`<p class="hint">미리보기에서 사진과 글 사이 <b>경계선을 ${area === "left" || area === "right" ? T("좌우로") : T("위아래로")} 끌면</b> 비율을 바꿀 수 있어요. 끌면 캔버스 폭은 그대로 두고 사진·글 칸 비율만 바뀌어요.</p>`
          : "") +
        select("bgFit", T("채우기"), [
          ["cover", T("칸을 꽉 채우기 (넘치는 부분 잘림)")],
          ["contain", T("사진 전체 보이기")],
        ]) +
        select("bgPos", T("보이는 부분") + help(T("꽉 채우기에서 사진의 어느 부분을 중심으로 보여줄지 정해요.")), [
          ["center", T("가운데")],
          ["top", T("위쪽")],
          ["bottom", T("아래쪽")],
          ["left", T("왼쪽")],
          ["right", T("오른쪽")],
        ]) +
        (area === "full"
          ? select("bgDimColor", T("덮는 색"), [
              ["", T("배경색과 같게")],
              ["#000000", T("검은색")],
              ["#ffffff", T("흰색")],
            ]) +
            range("bgDim", T("덮는 색 진하기 (%)"), 0, 95, 1) +
            T`<p class="hint">진할수록 글이 잘 보여요.${s.bgDimColor === "#000000" ? T(" 검은색으로 덮을 땐 <b>글자색을 밝게</b> 바꿔 주세요 (색상 테마의 Midnight·Ink처럼).") : ""}</p>`
          : T('<p class="hint">글 칸의 배경은 위의 배경색이에요. 캔버스 비율(배치)과 글 세로 위치 "가운데"를 함께 쓰면 예시처럼 정돈돼요.</p>')) +
        T('<button id="bgRemove" class="divider-add">사진 지우기</button>')
      : "") +
    "</div>"
  );
}
/* ───────── 색상 테마: 배경만이 아니라 글·대사·괄호·인물·형광펜 색을 한 벌로 ───────── */
// 색상 테마: 밝은 것은 색상환 순서(무채색 → 노랑·갈색 → 분홍 → 보라 → 파랑 → 민트 → 초록), 어두운 것은 끝에
const COLOR_THEMES = [
  { name: "Mono", bg: "#ffffff", text: "#111111", quote: "#111111", paren: "#777777", chars: ["#111111", "#555555", "#333333", "#888888"], mark: "#dddddd" },
  { name: "Paper", bg: "#f7f4ec", text: "#34312b", quote: "#7a4b2a", paren: "#8b8579", chars: ["#2f5d7c", "#9a4f5c", "#5d7a3e", "#7b5ea7"], mark: "#f2d76b" },
  { name: "Sepia", bg: "#f3e9d8", text: "#4a3727", quote: "#8a4b22", paren: "#9a8670", chars: ["#8a4b22", "#3f5f6e", "#7a3e48", "#5c6b3a"], mark: "#f0cf8a" },
  { name: "Kraft", bg: "#d9c4a3", text: "#3a2c1e", quote: "#7a2f1e", paren: "#6f5c45", chars: ["#7a2f1e", "#2f4a5a", "#5a3a6a", "#3f5a2a"], mark: "#f5e2a8" },
  { name: "Rose", bg: "#fbeff0", text: "#4a2f35", quote: "#c0506a", paren: "#a08a8e", chars: ["#c0506a", "#4f6fa8", "#b07a2f", "#5e8a6a"], mark: "#ffc2cf" },
  // Lavender(화이트 바이올렛)·Wind(아이스 민트): 거의 흰 바탕에 선명한 보라·청록 포인트, 형광펜은 글자가 잘 읽히게 옅게
  { name: "Lavender", bg: "#fbfaff", text: "#1f1b2b", quote: "#5b3fa6", paren: "#716a84", chars: ["#5b3fa6", "#a8406f", "#2d6a98", "#4b7537"], mark: "#ddd2f7" },
  { name: "Mist", bg: "#e6edf3", text: "#2d3a48", quote: "#2f6a96", paren: "#7a8896", chars: ["#2f6a96", "#8a4f7d", "#3f7f6a", "#a3642f"], mark: "#bfe0f5" },
  { name: "Wind", bg: "#f4fbfb", text: "#18303a", quote: "#1b6f80", paren: "#58767e", chars: ["#1b6f80", "#a94c3a", "#38599f", "#685399"], mark: "#bfece6" },
  { name: "Matcha", bg: "#e7eddf", text: "#2f3a2c", quote: "#4d6b33", paren: "#7d8a73", chars: ["#3d6e5a", "#8a5a3c", "#5b6aa0", "#a0527a"], mark: "#cfe39a" },
  { name: "Forest", bg: "#1f2a24", text: "#e4ece4", quote: "#a6d49f", paren: "#8a9a8c", chars: ["#a6d49f", "#e8b98a", "#9ec3e8", "#e0a3b8"], mark: "#4f6b4a" },
  { name: "Midnight", bg: "#202b3b", text: "#e3e8ef", quote: "#9cc3ef", paren: "#a9b4c4", chars: ["#9cc3ef", "#e6a6c3", "#a8d8a0", "#f0c987"], mark: "#5b6f9a" },
  { name: "Ink", bg: "#111214", text: "#ecebe6", quote: "#f0d58a", paren: "#8e8d88", chars: ["#f0d58a", "#9fc8f0", "#f0a39a", "#b6e0a8"], mark: "#5a5040" },
];
function colorThemesHTML() {
  return (
    T('<div class="group"><h3>색상 테마') +
    help(T("배경·본문·대사·괄호·인물·형광펜 색을 한 벌로 바꿔요. 바꾼 뒤 아래에서 하나씩 고칠 수 있어요.")) +
    '</h3><div class="theme-grid color-themes">' +
    COLOR_THEMES.map(
      (t, i) =>
        `<button type="button" data-color-theme="${i}" style="background:${t.bg};color:${t.text}"><span class="ct-name">${t.name}</span><span class="ct-dots">${[t.quote, t.paren, ...t.chars.slice(0, 2), t.mark].map((c) => `<i style="background:${c}"></i>`).join("")}</span></button>`,
    ).join("") +
    "</div></div>"
  );
}
function applyColorTheme(t) {
  const s = state.style;
  Object.assign(s, { background: t.bg, color: t.text, quoteColor: t.quote, parenColor: t.paren, accentColor: t.accent || t.chars[1] || t.quote });
  detectSpeakers();
  s.characters.forEach((c, i) => {
    c.color = t.chars[i % t.chars.length];
    delete c.nameColor;
  });
  markColor = t.mark;
  s.penColor = t.mark;
  // 이미 칠한 형광펜도 새 테마의 형광펜 색으로
  for (let m of state.marks || []) if (m.kind === "highlight") m.color = t.mark;
}
/* ───────── HTML 블록: 직접 쓴 HTML을 본문 사이에 끼워 넣기 (스크립트·외부 연결은 제거) ───────── */
let selectedHtml = null;
function htmlList() {
  return state.htmlBlocks || (state.htmlBlocks = []);
}
// HTML 블록 거르기: 스크립트·외부 삽입·이벤트·위험한 주소를 없앤다. 걸러낸 노드를 그대로 붙여서 문자열 재해석 틈도 없앤다
function sanitizedRoot(src) {
  let doc = new DOMParser().parseFromString("<div>" + String(src || "") + "</div>", "text/html"),
    root = doc.body.firstElementChild;
  root
    .querySelectorAll("script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,frame,frameset,noscript,template,audio,video,animate,set,animateMotion,animateTransform,handler,portal")
    .forEach((e) => e.remove());
  for (let el of root.querySelectorAll("*"))
    for (let a of [...el.attributes]) {
      let n = a.name.toLowerCase(),
        v = a.value.replace(/\s+/g, "").toLowerCase();
      if (n.startsWith("on") || n === "srcdoc" || (/^(href|src|xlink:href|action|formaction|poster)$/.test(n) && /^(javascript|vbscript|data:text)/.test(v))) el.removeAttribute(a.name);
    }
  return root;
}
function htmlNode(b, interactive) {
  // 크기(%)는 폭만 줄이는 게 아니라 블록 전체를 같은 비율로 축소한다 (안쪽은 본문 폭으로 조판한 뒤 scale)
  let o = document.createElement("div"),
    inner = document.createElement("div"),
    k = (b.width ?? 100) / 100;
  o.className = "html-block";
  inner.className = "html-inner";
  inner.append(...document.importNode(sanitizedRoot(b.html), true).childNodes);
  o.append(inner);
  o.style.width = k * 100 + "%";
  o.style.marginLeft = b.align === "left" ? "0" : "auto";
  o.style.marginRight = b.align === "right" ? "0" : "auto";
  if (k !== 1) {
    o.dataset.scale = k;
    inner.style.width = 100 / k + "%";
    inner.style.transform = `scale(${k})`;
    inner.style.transformOrigin = "0 0";
  }
  if (interactive) {
    o.dataset.htmlId = b.id;
    o.classList.add("is-movable");
    if (selectedHtml === b.id) {
      o.classList.add("divider-selected");
      o.append(objectTools("html", b.id));
    }
    o.title = T("끌어서 이동 · 누르면 편집");
    o.onpointerdown = (e) => armDrag(e, { kind: "html", id: b.id, el: o, longPress: true });
    o.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectedHtml = b.id;
      activePara = -1;
      choose("html");
      render();
      setTimeout(() => document.querySelector(`[data-html-id="${b.id}"] textarea`)?.focus({ preventScroll: true }), 30);
    };
  }
  return o;
}
function htmlPanel() {
  let n = paraTotal(),
    positions = [[-1, T("본문 맨 아래")], ...Array.from({ length: n }, (_, i) => [i, T`${i + 1}번째 문단 앞`])],
    opts = (v) => positions.map(([k, l]) => `<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${l}</option>`).join("");
  return (
    T('<div class="group"><h3>HTML 블록') +
    help(T("표, 목록, 강조 상자, SVG 그림 등을 HTML로 직접 써서 본문 사이에 넣어요. 스크립트와 외부 연결은 지워져요.")) +
    "</h3>" +
    htmlList()
      .map(
        (b, i) =>
          T`<div class="html-row${selectedHtml === b.id ? " active" : ""}" data-html-id="${esc(b.id)}"><div class="html-row-head"><span class="mono">${i + 1}</span><select data-html-at="${esc(b.id)}" aria-label="HTML 블록 ${i + 1} 위치">${opts(b.at >= n ? -1 : b.at)}</select><button type="button" data-html-remove="${esc(b.id)}" aria-label="HTML 블록 ${i + 1} 삭제">×</button></div><textarea data-html-edit="${esc(b.id)}" spellcheck="false" rows="4" aria-label="HTML 블록 ${i + 1} 내용">${esc(b.html)}</textarea><div class="html-size"><span>크기</span><input type="range" min="10" max="100" step="1" value="${b.width ?? 100}" data-html-width="${esc(b.id)}" aria-label="HTML 블록 ${i + 1} 크기"><output>${b.width ?? 100}%</output><select data-html-align="${esc(b.id)}" aria-label="HTML 블록 ${i + 1} 정렬">${[["center", T("가운데")], ["left", T("왼쪽")], ["right", T("오른쪽")]].map(([v, n]) => `<option value="${v}" ${(b.align || "center") === v ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>`,
      )
      .join("") +
    T('<button id="addHtml" class="divider-add">＋ HTML 블록 추가</button><p class="hint">예) &lt;div style="border:1px solid; padding:8px"&gt;메모&lt;/div&gt; · 다른 사이트의 그림 주소는 저장 이미지에 안 나올 수 있어요.</p></div>')
  );
}
/* 실제 조판 높이로 페이지를 나눈다: 화면 밖에서 전체 글을 한 장으로 조판해 문단 위치를 잰 뒤,
   한 장에 들어갈 만큼씩 끊는다. (제목·출처 등 매 장 반복되는 부분의 높이도 계산에 넣음) */
function splitByHeight(pageH) {
  const s = state.style,
    saved = state.pageBreaks;
  state.pageBreaks = [];
  let host = exportHost(),
    root = document.createElement("article");
  buildPage(root, { page: 0, natural: true });
  host.replaceChildren(root);
  fitHtmlBlocks(root);
  try {
    let body = root.querySelector(".typeset-body"),
      cols = +s.columns === 2 && s.writing !== "vertical" ? 2 : 1;
    if (cols === 2) {
      body.style.columnCount = "1";
      body.style.width = `calc((100% - ${parseFloat(body.style.columnGap) || 0}px) / 2)`;
    }
    let avail = (pageH - (root.offsetHeight - body.offsetHeight)) * cols;
    if (avail < 40) throw Error(T("페이지 높이가 너무 작아요. 여백이나 제목 크기를 줄여 주세요."));
    let bodyTop = body.getBoundingClientRect().top,
      blocks = [],
      pendingTop = null,
      maxBottom = 0;
    for (let el of body.children) {
      let r = el.getBoundingClientRect(),
        top = r.top - bodyTop;
      maxBottom = Math.max(maxBottom, r.bottom - bodyTop);
      if (el.tagName === "P" && el.dataset.paraIndex !== undefined) {
        blocks[+el.dataset.paraIndex] = [pendingTop ?? top, maxBottom];
        pendingTop = null;
      } else if (pendingTop === null) pendingTop = top;
    }
    let breaks = [],
      start = blocks[0]?.[0] ?? 0;
    for (let i = 1; i < blocks.length; i++) {
      if (!blocks[i]) continue;
      if (blocks[i][1] - start > avail) {
        breaks.push(i);
        start = blocks[i][0];
      }
    }
    // '본문 맨 아래'의 사진·HTML 블록은 마지막 장에 붙으므로, 그 높이까지 들어가도록 마지막 장을 한 번 더 나눈다
    let endBottom = maxBottom,
      first = breaks.length ? breaks[breaks.length - 1] : 0;
    if (endBottom - start > avail) {
      let k = -1;
      for (let i = first + 1; i < blocks.length; i++)
        if (blocks[i] && endBottom - blocks[i][0] <= avail) {
          k = i;
          break;
        }
      if (k < 0 && blocks.length - 1 > first) k = blocks.length - 1;
      if (k > first) breaks.push(k);
    }
    return breaks;
  } catch (e) {
    state.pageBreaks = saved;
    throw e;
  } finally {
    root.remove();
  }
}
function splitByChars(n) {
  let b = [],
    len = 0;
  state.text.split(/\n\n+/).forEach((p, i) => {
    if (i && len + p.length > n) {
      b.push(i);
      len = 0;
    }
    len += p.length + 2;
  });
  return b;
}
/* 고정 캔버스에서 i쪽이 넘치는지 (화면 밖에서 조판해 확인) */
function pageOverflows(i) {
  let fixed = pageHeight();
  if (!fixed) return false;
  let host = exportHost(),
    root = document.createElement("article");
  buildPage(root, { page: i });
  host.replaceChildren(root);
  try {
    fitHtmlBlocks(root);
    fitAutoText(root);
    let w = root.querySelector(".typeset-wrapper"),
      cs = getComputedStyle(root);
    return w.offsetHeight > root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 1;
  } finally {
    root.remove();
  }
}
function runAutoSplit() {
  try {
    let fixed = pageHeight(),
      before = JSON.stringify(state.pageBreaks || []);
    if (!fixed && splitMode === "chars") state.pageBreaks = splitByChars(Math.max(50, splitChars));
    else state.pageBreaks = splitByHeight(fixed || Math.max(200, splitHeight));
    currentPage = 0;
    render();
    commit();
    let over = pageRanges()
      .map((_, i) => i)
      .filter(pageOverflows);
    if (over.length)
      notice(
        T`${over.map((i) => i + 1).join(", ")}쪽은 여전히 넘쳐요. 한 장보다 긴 문단이나 큰 사진·HTML 블록이 있어서예요. 크기를 줄이거나, 미리보기에서 새 장을 시작할 문단을 누른 뒤 나타나는 막대의 '새 장'을 눌러 직접 나눠 주세요.`,
      );
    else if (JSON.stringify(state.pageBreaks) === before) notice(T("이미 알맞게 나뉘어 있어요."));
    else notice(T`총 ${pageRanges().length}페이지로 나눴어요. 마음에 안 들면 실행 취소(↶)로 되돌릴 수 있어요.`);
  } catch (e) {
    notice(e.message);
  }
}
function checkOverflow() {
  let note = $("overflowNote"),
    p = $("paper"),
    w = p.querySelector(".typeset-wrapper");
  if (!note) return;
  let s = state.style,
    over = !!pageHeight() && w && w.offsetHeight > p.clientHeight - s.top - s.bottom + 1;
  note.hidden = !over;
}
/* 글자 자동 줄이기: 정해진 캔버스(비율)에서 글이 넘치면 제목·본문·대사·출처 글자를 같은 비율로 줄여 한 장에 맞춘다
   (40%까지. 그래도 넘치면 그대로 두고 '넘침' 안내). 미리보기와 저장 이미지에서 똑같이 부른다 */
function fitAutoText(root) {
  const s = state.style;
  delete root.dataset.autoFit;
  if (!s.autoFit || !pageHeight() || s.writing === "vertical") return;
  let w = root.querySelector(".typeset-wrapper");
  if (!w) return;
  let cs = getComputedStyle(root),
    avail = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 1;
  if (w.offsetHeight <= avail) return;
  let els = [w, ...w.querySelectorAll("*")].filter((el) => el === w || el.style.fontSize),
    base = els.map((el) => parseFloat(el.style.fontSize || getComputedStyle(el).fontSize));
  let apply = (k) => els.forEach((el, i) => (el.style.fontSize = (base[i] * k).toFixed(2) + "px"));
  let lo = 0.4,
    hi = 1;
  apply(lo);
  if (w.offsetHeight > avail) {
    apply(1);
    return;
  }
  for (let i = 0; i < 9; i++) {
    let mid = (lo + hi) / 2;
    apply(mid);
    if (w.offsetHeight <= avail) lo = mid;
    else hi = mid;
  }
  apply(lo);
  root.dataset.autoFit = Math.round(lo * 100);
}
/* 삽화 칸 자동 크기: 지금 글 높이(또는 페이지 폭)에 맞춰 사진을 원래 비율대로 붙이고 그만큼 캔버스를 넓힌다 (문서에 붙은 뒤 호출) */
function fitIllustration(root) {
  const s = state.style,
    area = root.dataset.art;
  if (!area) return;
  let im = root.querySelector(".page-bg img"),
    aspect = s.bgAspect || (im?.naturalWidth ? im.naturalWidth / im.naturalHeight : 0.75),
    side = area === "left" || area === "right",
    cap = area[0].toUpperCase() + area.slice(1),
    fixed = pageHeight();
  if (side) {
    // 칸 폭 = 글 높이 × 사진 비율. 너무 넓어지면 상한에서 멈추고, 사진은 자르지 않고 원래 비율로 칸 가운데에 세운다
    let h = root.offsetHeight,
      cap = fixed ? s.width * 0.6 : s.width,
      w = Math.round(Math.min(h * aspect, cap)),
      ih = Math.min(h, Math.round(w / aspect));
    if (!fixed) root.style.width = s.width + w + "px";
    root.style["padding" + (area === "left" ? "Left" : "Right")] = w + s.padding + "px";
    Object.assign(im.style, { width: w + "px", height: ih + "px", top: Math.round((h - ih) / 2) + "px" });
  } else {
    let h = Math.round(Math.min(s.width / aspect, s.width * 1.5));
    root.style["padding" + cap] = h + s[area] + "px";
    im.style.height = h + "px";
  }
}
/* 사진·글 경계선: 위치 맞추기와 끌어서 비율 바꾸기 */
function placeArtHandle(root) {
  let h = root.querySelector(".art-handle"),
    s = state.style;
  if (!h) return;
  let area = s.bgArea,
    cap = area[0].toUpperCase() + area.slice(1),
    pad = parseFloat(root.style["padding" + cap]) || 0,
    size = pad - (area === "left" || area === "right" ? s.padding : s[area]);
  h.style.cssText = area === "left" ? `left:${size}px` : area === "right" ? `right:${size}px` : area === "top" ? `top:${size}px` : `bottom:${size}px`;
}
function startArtResize(e, root, area) {
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopPropagation();
  let s = state.style,
    side = area === "left" || area === "right",
    k = root.getBoundingClientRect().width / root.offsetWidth,
    cap = area[0].toUpperCase() + area.slice(1),
    start = side ? e.clientX : e.clientY,
    size0 = (parseFloat(root.style["padding" + cap]) || 0) - (side ? s.padding : s[area]),
    total = root.offsetWidth;
  // 자동 → 직접: 지금 캔버스 폭을 그대로 고정하고 사진 칸 비율만 바꾼다
  if (side) {
    if ((s.bgSizeMode || "auto") === "auto") s.bgAutoWidth = s.width; // 자동으로 되돌릴 때 쓸 원래 글 칸 폭
    s.width = total;
    s.bgSize = Math.round((size0 / total) * 1000) / 10;
  } else s.bgHeight = Math.round(size0);
  s.bgSizeMode = "manual";
  // 끄는 동안 미리보기를 다시 그리면 손잡이가 새로 만들어지므로, 움직임은 창 전체에서 받는다
  let move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      ev.preventDefault();
      let d = ((side ? ev.clientX : ev.clientY) - start) / k,
        dir = area === "left" || area === "top" ? 1 : -1;
      if (side) s.bgSize = Math.max(15, Math.min(80, Math.round(((size0 + d * dir) / total) * 1000) / 10));
      else s.bgHeight = Math.max(60, Math.min(1400, Math.round(size0 + d * dir)));
      render();
    },
    up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.body.classList.remove("art-resizing");
      render();
      panel();
      commit();
    };
  document.body.classList.add("art-resizing");
  window.addEventListener("pointermove", move, { passive: false });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
/* 부드러운 물결 한 마디 (사인 곡선 두 번의 2차 베지어) */
function waveImage(color, opacity) {
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10" preserveAspectRatio="none"><path d="M0 5 Q5 1 10 5 T20 5" fill="none" stroke="${color}" stroke-opacity="${Math.max(0.25, opacity)}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
/* 축소한 HTML 블록은 transform이 높이를 줄이지 않으므로, 실제 높이에 맞춰 바깥 높이를 정한다 (문서에 붙은 뒤 호출) */
function fitHtmlBlocks(root) {
  for (let o of root.querySelectorAll(".html-block[data-scale]")) {
    let inner = o.firstElementChild;
    o.style.height = Math.ceil(inner.offsetHeight * +o.dataset.scale) + "px";
  }
}
/* 세로쓰기는 글이 길어지면 왼쪽으로 늘어나므로 페이지 폭을 내용에 맞춰 넓힌다 (문서에 붙은 뒤 호출) */
function fitVertical(root) {
  const s = state.style;
  if (s.writing !== "vertical") return;
  let body = root.querySelector(".typeset-body"),
    wrapper = root.querySelector(".typeset-wrapper");
  // 캔버스 높이가 고정이면 세로쓰기 줄 길이를 남은 높이에 맞춘다 (넘쳐서 글자가 잘리지 않게)
  if (pageHeight() && !root.dataset.natural) {
    let cs = getComputedStyle(root),
      avail = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (wrapper.offsetHeight - body.offsetHeight);
    body.style.height = Math.max(120, Math.floor(avail)) + "px";
  }
  let extra = body.scrollWidth - body.clientWidth;
  if (extra > 0) root.style.width = s.width + Math.ceil((extra * s.widthScale) / 100) + 1 + "px";
}
function addParaTools(para, idx) {
  const s = state.style;
  para.classList.toggle("selected-para", idx === activePara);
  let tools = document.createElement("span");
  tools.className = "para-tools";
  let sel = document.createElement("select");
  sel.setAttribute("aria-label", T("문단 화자"));
  for (let [id, name] of [["", T("자동")], ["narration", T("서술 (지문)")], ...s.characters.map((c) => [c.id, c.name])]) sel.add(new Option(name, id));
  sel.value = (state.paraAssign || {})[idx] || "";
  sel.onchange = () => {
    (state.paraAssign ||= {})[idx] = sel.value;
    render();
    commit();
  };
  tools.append(sel);
  let sep = () => {
    let x = document.createElement("i");
    x.className = "tool-sep";
    tools.append(x);
  };
  let broken = (state.pageBreaks || []).includes(idx);
  // [⠿](막대 왼쪽 바깥 별도 칸) [화자] | [↑][↓] | [새 장][×] — 긴 이름(data-long)은 모바일 막대와 설명에 쓴다
  let grip = document.createElement("button");
  grip.type = "button";
  grip.textContent = "⠿";
  grip.title = T("끌어서 문단 이동");
  grip.setAttribute("aria-label", T("끌어서 문단 이동"));
  grip.className = "grip grip-out";
  grip.onpointerdown = (e) => {
    e.stopPropagation();
    armDrag(e, { kind: "para", from: idx, el: para });
  };
  tools.prepend(grip);
  sep();
  for (let item of [
    ["↑", T("위로"), () => movePara(idx, idx - 1)],
    ["↓", T("아래로"), () => movePara(idx, idx + 1)],
    null,
    [broken ? T("장 합치기") : T("새 장"), broken ? T("장 합치기") : T("여기서 새 장"), () => toggleBreak(idx), "text-btn"],
    ["×", T("문단 삭제"), () => deletePara(idx), "danger"],
  ]) {
    if (!item) {
      sep();
      continue;
    }
    let [label, long, action, cls] = item;
    let b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.title = long;
    b.setAttribute("aria-label", long);
    b.dataset.long = long;
    if (cls) b.className = cls;
    if (action)
      b.onclick = (e) => {
        e.stopPropagation();
        action();
      };
    else
      b.onpointerdown = (e) => {
        e.stopPropagation();
        armDrag(e, { kind: "para", from: idx, el: para });
      };
    tools.append(b);
  }
  para.append(tools);
  para.onclick = (e) => {
    if (e.target.closest("select") || !window.getSelection()?.isCollapsed) return;
    let hs = e.target.closest('[class*="highlight-"][data-offset]');
    if (hs) {
      let at = +hs.dataset.offset,
        m = (state.marks || []).find((m) => m.kind === "highlight" && m.start <= at && m.end > at);
      if (m) {
        activeHighlight = { start: m.start, end: m.end };
        markColor = m.color;
        markMode = m.mode;
        markOpacity = m.opacity;
        savePens();
        if ($("markColor")) $("markColor").value = markColor;
        if ($("markMode")) $("markMode").value = markMode;
        if ($("markOpacity")) $("markOpacity").value = markOpacity;
        notice(T("이 형광펜을 골랐어요. 부분 서식에서 모양·색·투명도를 바꾸면 바로 바뀌어요."));
      }
    } else activeHighlight = null;
    activePara = idx;
    $("paper")
      .querySelectorAll("p")
      .forEach((x) => x.classList.toggle("selected-para", x === e.currentTarget));
    syncMobilePara();
  };
}
let previewSize = "";
function layoutPreview() {
  let p = $("paper"),
    frame = $("paperFrame"),
    area = $("previewarea"),
    w = p.offsetWidth,
    h = p.offsetHeight;
  if (!w) return;
  let fit = Math.min(1, Math.max(0.15, (area.clientWidth - 4) / w)),
    r = fit * zoom,
    key = [w, h, r].join();
  $("zoomLabel").textContent = Math.round(zoom * 100) + "%";
  if (key === previewSize) return;
  previewSize = key;
  p.style.transform = `scale(${r})`;
  p.style.setProperty("--inv", 1 / r);
  frame.style.width = w * r + "px";
  frame.style.height = h * r + "px";
}
