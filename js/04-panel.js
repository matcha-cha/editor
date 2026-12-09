/* cha EXCERPT EDITOR — 미리보기 갱신·설정 패널·탭·버튼 동작
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
function render() {
  queueMicrotask(syncMobilePara);
  const s = state.style,
    p = $("paper");
  ensureFontLink(s.font);
  buildPage(p, { page: currentPage, interactive: true });
  p.classList.toggle("framed", !s.border);
  fitHtmlBlocks(p);
  fitVertical(p);
  fitIllustration(p);
  fitAutoText(p);
  placeArtHandle(p);
  previewSize = "";
  layoutPreview();
  updatePages();
  let n = state.text ? paraTotal() : 0;
  $("count").textContent = `${state.text.length.toLocaleString()}자 · ${n}문단`;
  $("dimensions").textContent = pageHeight() ? `${p.offsetWidth} × ${pageHeight()} PX` : `${p.offsetWidth} PX / AUTO`;
  checkOverflow();
  if ($("navstat")) $("navstat").textContent = `CHARS ${state.text.length}\nPARA ${n}`;
  if (typeof updateEmptyState === "function") updateEmptyState();
}
function field(label, html) {
  return `<div class="field"><label>${label}</label><div>${html}</div></div>`;
}
// 이름에 도움말 아이콘(HTML)이 섞여 있어도 속성에는 글자만 들어가게
function plain(label) {
  return esc(String(label).replace(/<[^>]*>/g, "").trim());
}
function range(k, label, min, max, step) {
  let v = state.style[k] ?? (k === "columnGap" ? 32 : k === "dialoguePt" || k === "speakerPt" ? Math.round(textPt(k) * 2) / 2 : 0);
  return field(
    label,
    `<div class="range"><div class="range-top"><input aria-label="${plain(label)}" type="range" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${v}"><input aria-label="${plain(label)} 수치" type="number" inputmode="decimal" data-key="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></div>${jumpButtons(k, label, min, max, step)}</div>`,
  );
}
// 한 칸·5칸·10칸씩 움직이는 버튼 (범위가 좁으면 큰 단위는 뺀다). 숫자는 실제로 바뀌는 양
function jumpButtons(k, label, min, max, step) {
  let span = Number(max) - Number(min),
    mults = [1, 5, 10].filter((m) => m === 1 || span >= m * step * 2),
    fmt = (m) => String(Number((m * step).toFixed(4))),
    btn = (d) => {
      let m = Math.abs(d),
        txt = (d > 0 ? "+" : "−") + fmt(m);
      return `<button type="button" class="j${m}${d === 1 ? " j-mid" : ""}" data-step="${k}" data-dir="${d}" aria-label="${plain(label)} ${txt}">${txt}</button>`;
    };
  return `<div class="jumps">${[...mults].reverse().map((m) => btn(-m)).join("")}${mults.map((m) => btn(m)).join("")}</div>`;
}
function select(k, label, opts) {
  return field(
    label,
    `<select aria-label="${plain(label)}" data-key="${k}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(state.style[k]) === String(v) ? "selected" : ""}>${n}</option>`).join("")}</select>`,
  );
}
function color(k, label, fallback, resettable) {
  let v = state.style[k] || fallback || "#000000",
    own = !!state.style[k];
  return field(
    label,
    `<div class="color-row"><input aria-label="${plain(label)}" type="color" data-key="${k}" value="${v}"><span class="mono" data-color-label="${k}">${resettable && !own ? "본문과 같게" : v}</span>${resettable && own ? `<button type="button" data-color-reset="${k}">기본으로</button>` : ""}</div>` +
      swatches(k),
  );
}
/* 이 문서에서 쓰는 색 견본: 어느 색 칸에서든 눌러서 같은 색을 고를 수 있게 */
function docColors() {
  const s = state.style;
  let list = [s.color, s.background, s.quoteColor, s.parenColor, textMarkColor, markColor];
  for (let c of s.characters) list.push(c.color, c.nameColor);
  for (let m of state.marks || []) if (m.color) list.push(m.color);
  return [...new Set(list.filter((c) => /^#[0-9a-f]{6}$/i.test(c || "")).map((c) => c.toLowerCase()))].slice(0, 14);
}
function swatches(target) {
  return (
    `<div class="swatches" role="group" aria-label="문서 색 견본">` +
    docColors()
      .map((c) => `<button type="button" class="swatch" data-swatch="${c}" data-for="${target}" style="background:${c}" aria-label="${c}"></button>`)
      .join("") +
    "</div>"
  );
}
/* 도움말 ! 말풍선: 설정 칸 안에 그리지 않고 화면 위에 띄워서, 주변 배치가 흔들리지 않게 */
let helpTip;
function showHelpTip(el) {
  if (!helpTip) {
    helpTip = document.createElement("div");
    helpTip.id = "helpTip";
    helpTip.setAttribute("role", "tooltip");
    document.body.append(helpTip);
  }
  helpTip.textContent = el.dataset.help;
  helpTip.hidden = false;
  let r = el.getBoundingClientRect(),
    w = helpTip.offsetWidth,
    h = helpTip.offsetHeight,
    top = r.bottom + 6 + h > innerHeight - 4 ? r.top - 6 - h : r.bottom + 6;
  helpTip.style.left = Math.max(4, Math.min(r.left - 4, innerWidth - w - 4)) + "px";
  helpTip.style.top = Math.max(4, top) + "px";
}
function hideHelpTip() {
  if (helpTip) helpTip.hidden = true;
}
document.addEventListener("mouseover", (e) => {
  let el = e.target.closest?.(".help");
  if (el && matchMedia("(hover: hover)").matches) showHelpTip(el);
});
document.addEventListener("mouseout", (e) => {
  if (e.target.closest?.(".help") && !e.relatedTarget?.closest?.(".help")) hideHelpTip();
});
document.addEventListener("focusin", (e) => e.target.matches?.(".help") && showHelpTip(e.target));
document.addEventListener("focusout", (e) => e.target.matches?.(".help") && hideHelpTip());
document.addEventListener("scroll", hideHelpTip, true);
function help(text) {
  return `<span class="help" tabindex="0" role="button" aria-label="도움말: ${esc(text)}" data-help="${esc(text)}">!</span>`;
}
function inactive(off, html) {
  return off ? `<div class="inactive">${html}</div>` : html;
}
function textfield(k, label) {
  return field(label, `<input style="width:100%" aria-label="${plain(label)}" data-key="${k}" type="text" value="${esc(state.style[k])}">`);
}
function toggle(k, label) {
  return `<label class="toggle-chip"><input type="checkbox" data-key="${k}" ${state.style[k] ? "checked" : ""}><span>${label}</span></label>`;
}
// 글자 → 글꼴·크기 탭의 설정 (초기 설정 조판에서도 유지)
const FONT_KEYS = ["font", "baseFont", "fontEn", "fontJp", "size", "spacing", "line", "widthScale", "word", "bold", "italic", "parenSize", "dialoguePt", "speakerPt"];
const groups = {
  type: ["font", "size", "spacing", "line", "widthScale", "word", "color", "bold", "italic"],
  paragraph: ["paragraph", "indent", "align", "bodyMode", "columns", "columnGap", "writing", "verticalHeight"],
  layout: ["width", "padding", "top", "bottom", "ratio", "valign", "canvasHeight", "autoFit"],
  design: [
    "color",
    "background",
    "border",
    "radius",
    "title",
    "credit",
    "titleMode",
    "titleSize",
    "titleAlign",
    "subtitle",
    "creditMode",
    "creditSize",
    "ornament",
    "ornamentAt",
    "pageAlign",
    "pageLabel",
    "creditBook",
    "creditAuthor",
    "creditPublisher",
    "creditPage",
    "creditFormat",
    "bgImage",
    "bgDim",
    "bgDimColor",
    "watermark",
    "markPos",
  ],
  marks: [],
  characters: ["characters", "speakerMode"],
};
document.addEventListener("click", (e) => {
  if (e.target.id === "resetPartialFont") applyPartialFont(null);
});
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!selection) return;
    if (e.target.closest("#controls,#selectionPopup")) return;
    selection = null;
    document.querySelectorAll(".font-picked").forEach((x) => x.classList.remove("font-picked"));
    let hint = document.getElementById("fontScope");
    if (hint) hint.textContent = "본문 전체 글꼴";
    let reset = document.getElementById("resetPartialFont");
    if (reset) reset.hidden = true;
  },
  true,
);
function dividerPanel() {
  let n = paraTotal(),
    opts = (list, v) => list.map(([k, l]) => `<option value="${k}" ${String(k) === String(v) ? "selected" : ""}>${l}</option>`).join("");
  return (
    '<div class="group divider-group"><h3>구분선</h3>' +
    (dividerList().length ? "" : '<p class="hint">아직 구분선이 없어요.</p>') +
    dividerList()
      .map(
        (d, i) =>
          `<div class="divider-row${selectedDivider === d.id ? " active" : ""}"><span class="mono">${i + 1}</span><select data-divider-kind="${esc(d.id)}" aria-label="구분선 ${i + 1} 모양">${opts(dividerKinds, DIVIDER_SHAPES[d.kind] ? d.kind : "solid")}</select><span class="divider-where">${d.at < 0 || d.at >= n ? "맨 아래" : d.at + 1 + "번째 문단 앞"}</span><button data-divider-remove="${esc(d.id)}" aria-label="구분선 ${i + 1} 삭제">×</button><label class="divider-gap">위아래 여백<input type="range" min="0" max="80" step="1" value="${d.gap ?? 12}" data-divider-gap="${esc(d.id)}" aria-label="구분선 ${i + 1} 위아래 여백"><output>${d.gap ?? 12}px</output></label></div>`,
      )
      .join("") +
    '<button id="addDivider" class="divider-add">＋ 구분선 추가</button>' +
    field("새 구분선", `<select aria-label="새 구분선 기본 모양" data-key="ornament">${opts(dividerKinds, defaultDividerKind())}</select>`) +
    '<p class="hint">미리보기에서 문단을 먼저 누르면 그 문단 앞에 추가돼요. 위치는 미리보기에서 구분선을 끌어서 옮겨요(휴대폰은 길게 누른 뒤 움직이기).</p></div>'
  );
}
// 글꼴 고르기: 한국어(본문)·영어·일본어를 각각 기억한다
function fontPicker() {
  let lf = langFonts(state.style),
    lang = fontTab === "en" || fontTab === "jp" ? fontTab : null,
    cur = lang ? lf[lang] : lf.base,
    list = lang ? [["", "쓰지 않음 (한국어 글꼴 그대로)"], ...foreignFonts[lang].map((n) => [n, n])] : fontTab === "local" ? customFonts : fontOptions,
    opt = ([v, n]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(n)}</option>`,
    // 영어·일본어는 쓰임새별 묶음, 예전에 고른 뒤 목록에서 빠진 글꼴은 맨 아래 따로
    grouped = lang
      ? opt(["", "쓰지 않음 (한국어 글꼴 그대로)"]) +
        FOREIGN_GROUPS[lang].map(([g, names]) => `<optgroup label="${esc(g)}">${names.map((n) => opt([n, n])).join("")}</optgroup>`).join("") +
        (cur && !FOREIGN_GROUPS[lang].some(([, l]) => l.includes(cur)) ? `<optgroup label="예전에 고른 글꼴">${opt([cur, cur])}</optgroup>` : "")
      : fontTab === "ko"
        ? (list.some(([v]) => String(v) === String(cur)) ? "" : `<option value="" selected hidden>—</option>`) +
          KOREAN_GROUPS.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(opt).join("")}</optgroup>`).join("")
        : null,
    tip = {
      ko: "한글과 숫자·기호(따옴표, 괄호, 말줄임표 등)는 늘 이 글꼴로 써요. 영어·일본어 글꼴을 고르지 않으면 영문·일본어도 이 글꼴이에요.",
      en: "영문자(A–Z, é·ü 같은 악센트 글자)에만 적용돼요. 한글·숫자·따옴표 같은 기호는 한국어 글꼴 그대로예요.",
      jp: "히라가나·가타카나·한자에만 적용돼요. 한글·영문·숫자·기호는 각각 한국어·영어 글꼴 그대로예요. 글 속 한자(漢字)도 일본어 글꼴로 바뀌어요.",
      local: "올린 폰트는 한국어 글꼴 자리에 쓰여요(한글·숫자·기호, 영어·일본어 글꼴을 고르지 않은 글자).",
    }[fontTab],
    label = (lang === "en" ? "영어 글꼴" : lang === "jp" ? "일본어 글꼴" : "글꼴") + help(tip),
    known = list.some(([v]) => String(v) === String(cur));
  return field(
    label,
    `<select aria-label="${plain(label)}" data-key="font">${grouped ?? (known ? "" : `<option value="" selected hidden>—</option>`) + list.map(opt).join("")}</select>`,
  );
}
// 대사 디자인: 이름만 늘어놓는 대신 작은 모양 그림으로 고르기
const SPEAKER_MODES = [
  ["color", "대사만", '<span class="sm-q">“그냥.”</span>'],
  ["inline", "이름 + 대사", '<b class="sm-n">민호</b> · <span class="sm-q">“그냥.”</span>'],
  ["stack", "이름 위 / 대사 아래", '<b class="sm-n sm-block">민호</b><span class="sm-q">“그냥.”</span>'],
  ["line", "세로선", '<span class="sm-line"><b class="sm-n sm-block">민호</b><span class="sm-q">“그냥.”</span></span>'],
  ["box", "테두리 박스", '<span class="sm-box"><b class="sm-n sm-block">민호</b><span class="sm-q">“그냥.”</span></span>'],
  ["bubble", "메신저 말풍선", '<b class="sm-n sm-block">민호</b><span class="sm-bubble">“그냥.”</span>'],
  ["tag", "이름표", '<b class="sm-tag">민호</b><span class="sm-q">“그냥.”</span>'],
  ["script", "대본", '<span class="sm-script"><b class="sm-n">민호</b><span class="sm-q">“그냥.”</span></span>'],
];
function speakerModePicker() {
  let cur = state.style.speakerMode || "inline";
  return (
    '<div class="field field-wide"><label>대사 디자인' +
    help("이름(화자)과 대사를 어떤 모양으로 보여줄지 골라요. 원문에 ‘이름 | “대사”’로 쓴 줄에 적용돼요.") +
    '</label><div class="speaker-modes" role="radiogroup" aria-label="대사 디자인">' +
    SPEAKER_MODES.map(
      ([k, n, demo]) =>
        `<button type="button" role="radio" aria-checked="${cur === k}" data-speaker-mode="${k}" class="${cur === k ? "active" : ""}"><span class="sm-demo" aria-hidden="true">${demo}</span><span class="sm-name">${n}</span></button>`,
    ).join("") +
    "</div></div>"
  );
}
function sectionHTML(t) {
  let s = state.style,
    html = "";
  if (t === "type") {
    html =
      '<div class="font-scope"><span id="fontScope">' +
      (selection ? "선택한 글자만 변경" : "본문 전체 글꼴") +
      '</span><button id="resetPartialFont" ' +
      (selection ? "" : "hidden") +
      '>부분 글꼴 초기화</button></div><div class="font-tabs">' +
      [
        ["ko", "한국어"],
        ["en", "영어"],
        ["jp", "일본어"],
        ["local", "내 폰트"],
      ]
        .map(([k, n]) => '<button data-font-tab="' + k + '" class="' + (fontTab === k ? "active" : "") + '">' + n + "</button>")
        .join("") +
      "</div>" +
      fontPicker() +
      (fontTab === "local" ? '<label>내 폰트 추가 <input id=fontUpload type=file accept=".ttf,.otf,.woff,.woff2"></label>' : "") +
      range("size", "크기", 10, 64, 1) +
      range("spacing", "자간", -5, 10, 0.1) +
      range("line", "행간", 1, 3, 0.05) +
      range("widthScale", "장평" + help("글자의 가로 폭 비율이에요. 100보다 작으면 홀쭉하게, 크면 넓게."), 70, 130, 1) +
      toggle("bold", "굵게") +
      toggle("italic", "기울임") +
      '<div class="group"><h3>괄호 ( ) 안 글자' +
      help("번역 병기나 속마음처럼 괄호로 묶인 부분만 색과 크기를 따로 정해요.") +
      "</h3>" +
      range("parenSize", "크기 (%)", 50, 150, 1) +
      '<p class="hint">글자색은 위의 「색」 탭에서 바꿔요.</p>' +
      "</div>" +
      `<details class="group" ${advancedOpen ? "open" : ""}><summary>고급 설정</summary>${range("word", "어간" + help("단어와 단어 사이 간격이에요."), -5, 20, 0.5)}</details>`;
  }
  if (t === "images") {
    let x = photoList().find((x) => x.id === selectedPhoto);
    html =
      '<label>사진 추가 <input id="photoUpload" type="file" accept="image/*" multiple></label><div class="photo-list">' +
      photoList()
        .map((p, i) => '<button data-photo-select="' + p.id + '" class="' + (p.id === selectedPhoto ? "active" : "") + '">사진 ' + (i + 1) + "</button>")
        .join("") +
      "</div>" +
      (photoList().length && !x ? '<p class="hint">설정할 사진을 고르거나 미리보기에서 사진을 누르세요.</p>' : "");
    if (x) {
      let opt = (k, label, values) =>
        '<label class="photo-field">' +
        label +
        '<select data-photo-key="' +
        k +
        '">' +
        values
          .map(([v, n]) => '<option value="' + v + '" ' + (String(x[k]) === String(v) ? "selected" : "") + ">" + n + "</option>")
          .join("") +
        "</select></label>";
      let num = (k, label, min, max) =>
        '<label class="photo-field">' +
        label +
        '<input type="number" data-photo-key="' +
        k +
        '" min="' +
        min +
        '" max="' +
        max +
        '" value="' +
        x[k] +
        '"></label>';
      let n = paraTotal(),
        where = x.at < 0 || x.at >= n ? "본문 맨 아래" : x.at + 1 + "번째 문단 앞";
      html +=
        '<div class="photo-move"><span>위치: ' +
        where +
        '</span><button data-photo-move="-1" aria-label="사진을 한 문단 위로">▲ 위로</button><button data-photo-move="1" aria-label="사진을 한 문단 아래로">▼ 아래로</button></div>' +
        `<p class="hint">정렬: <b>${{ left: "왼쪽", center: "가운데", right: "오른쪽", "wrap-left": "왼쪽 · 글 감싸기", "wrap-right": "오른쪽 · 글 감싸기" }[x.align] || "가운데"}</b><br>미리보기에서 사진을 끌어 <b>문단 사이</b>에 놓으면 놓은 가로 위치(왼쪽·가운데·오른쪽)로, <b>문단 한가운데</b>에 놓으면 그 문단을 감싸요(굵은 세로 막대로 표시). 휴대폰은 길게 누른 뒤 움직여요.</p>` +
        `<label class="photo-field photo-size">크기 (%)<input type="range" data-photo-key="width" min="10" max="100" step="1" value="${Math.round(x.width)}" aria-label="사진 크기"><input type="number" data-photo-key="width" min="10" max="100" value="${Math.round(x.width)}" aria-label="사진 크기 수치"></label>` +
        '<div class="photo-move"><span>삽화 칸으로</span><button data-photo-art="left">◧ 왼쪽 채우기</button><button data-photo-art="right">오른쪽 채우기 ◨</button></div>' +
        '<p class="hint">크기는 사진 비율을 그대로 둔 채 바뀌어요. 미리보기에서 사진 오른쪽 아래 모서리를 끌어도 돼요. 위·아래·좌·우 핸들은 보이는 영역(비율)을 잘라요.</p>' +
        '<button id="photoResetCrop">원본 비율 복원</button>' +
        opt("line", "테두리", [
          ["none", "없음"],
          ["solid", "실선"],
          ["dotted", "점선"],
          ["double", "이중선"],
        ]) +
        num("border", "두께", 0, 20) +
        num("radius", "모서리", 0, 100) +
        num("gap", "여백", 0, 100) +
        '<label class="photo-field">테두리 색<input type="color" data-photo-key="color" value="' +
        x.color +
        '"></label><label>사진 교체<input id="photoReplace" type="file" accept="image/*"></label><button id="photoDelete">사진 삭제</button>';
    }
  }
  if (t === "source") {
    html = "<p>왼쪽 원문 입력란에서 글을 편집하세요. 미리보기는 같은 위치에 유지됩니다.</p>";
  }
  if (t === "marks") {
    html =
      '<div class="group"><h3>부분 서식</h3><p class="hint">미리보기에서 글자를 선택한 뒤 눌러요. 형광펜은 방금 칠했거나 미리보기에서 칠한 글자를 누르면, 모양·색·투명도를 바꾸는 즉시 바뀌어요.</p><div class="mark-tools"><button data-mark="bold">굵게</button><button data-mark="italic">기울임</button><button data-mark="underline">밑줄</button><button data-mark="strike">취소선</button><button data-mark="dot">방점</button><button data-mark="clear">서식 해제</button></div>' +
      '<h4 class="sub">글자색</h4><div class="mark-controls"><input type="color" id="textMarkColor" aria-label="선택 글자 색"><button data-mark="color">선택 글자에 적용</button></div>' +
      swatches("textMarkColor") +
      '<h4 class="sub">형광펜</h4><div class="mark-controls"><input type="color" id="markColor" aria-label="형광펜 색"><select id="markMode" aria-label="형광펜 모양"><option value="full">전체</option><option value="half">하프</option><option value="thin">얇게</option><option value="wave">물결</option><option value="hand">손그림</option><option value="round">둥글게</option></select></div>' +
      swatches("markColor") +
      '<label class="mark-opacity">투명도 <input id="markOpacity" type="range" min="0.1" max="1" step="0.05"></label><button data-mark="highlight">형광펜 적용</button>' +
      '<h3>선택 글자 가리기</h3><p class="hint">미리보기에서 글자를 선택한 후 적용하세요.</p><div class="mask-tools"><button data-mask="blur">블러</button><button data-mask="cover">불투명 가림</button><button data-mask="">가림 해제</button></div></div>';
  }
  if (t === "paragraph") {
    html =
      select("align", "정렬", [
        ["left", "왼쪽"],
        ["center", "가운데"],
        ["right", "오른쪽"],
        ["justify", "양쪽"],
      ]) +
      range("paragraph", "문단 간격", 0, 80, 1) +
      range("indent", "들여쓰기" + help("문단 첫 줄만 안쪽으로 들여 써요. 말풍선 대사에는 적용되지 않아요."), 0, 64, 1) +
      select("bodyMode", "첫 문단", [
        ["normal", "기본"],
        ["dropcap", "드롭캡"],
        ["initial", "이니셜"],
        ["first-emphasis", "첫 줄 강조"],
        ["quote-block", "인용문"],
      ]) +
      select("columns", "단 구성", [
        [1, "1단"],
        [2, "2단"],
      ]) +
      inactive(+s.columns !== 2 || s.writing === "vertical", range("columnGap", "단 사이 여백" + help("가로쓰기 2단에서만 적용돼요."), 0, 120, 1)) +
      select("writing", "쓰기 방향", [
        ["horizontal", "가로쓰기"],
        ["vertical", "세로쓰기"],
      ]) +
      inactive(s.writing !== "vertical", range("verticalHeight", "세로쓰기 높이" + help("세로쓰기에서만 적용돼요. 한 줄의 길이(세로 높이)예요."), 240, 1400, 10)) +
      (s.writing === "vertical" ? toggle("tcy", "숫자 두세 자리 가로로 묶기") : "");
  }
  if (t === "layout") {
    html =
      '<div class="size-presets">' +
      [
        [1080, 1080, "1:1"],
        [1080, 1350, "4:5"],
        [1080, 1440, "3:4"],
        [1080, 1920, "9:16"],
        [1200, 675, "16:9"],
        [720, 0, "자동"],
      ]
        .map(([w, h, n]) => `<button type="button" data-canvas="${w}x${h}"><b>${n}</b><span>${h ? w + "×" + h : w + " · 자동 높이"}</span></button>`)
        .join("") +
      "</div>" +
      range("width", "캔버스 가로 (px)", 320, 2400, 10) +
      range("padding", "좌우 여백", 0, 150, 1) +
      range("top", "상단 여백", 0, 150, 1) +
      range("bottom", "하단 여백", 0, 150, 1) +
      select("ratio", "캔버스 비율", [
        ["auto", "자동 (글 길이에 맞춤)"],
        ["1:1", "1:1"],
        ["4:5", "4:5"],
        ["3:4", "3:4"],
        ["9:16", "9:16"],
        ["16:9", "16:9"],
        ["custom", "직접 입력 (세로 px)"],
      ]) +
      (s.ratio === "custom" ? range("canvasHeight", "캔버스 세로 (px)", 200, 4000, 10) : "") +
      (s.ratio && s.ratio !== "auto"
        ? select("valign", "글 세로 위치" + help("캔버스가 글보다 클 때 글을 위·가운데·아래 중 어디에 둘지 정해요."), [
            ["top", "위"],
            ["center", "가운데"],
            ["bottom", "아래"],
          ]) +
          toggle("autoFit", "글이 넘치면 글자 자동으로 줄이기") +
          `<p class="hint">이미지 크기: ${s.width} × ${pageHeight()} px${s.autoFit && $("paper").dataset.autoFit ? ` · 지금 글자를 ${$("paper").dataset.autoFit}%로 줄였어요` : ""}</p>`
        : '<p class="hint">높이는 원문 길이에 맞춰 자동 조절돼요.</p>') +
      '<div class="group" id="splitGroup"><h3>페이지 자동 나누기</h3>' +
      (s.ratio && s.ratio !== "auto"
        ? '<p class="hint">캔버스 높이에 맞춰, 넘치는 문단을 다음 장으로 넘겨요.</p>'
        : field(
            "기준",
            `<select id="splitMode" aria-label="나누는 기준"><option value="height" ${splitMode === "height" ? "selected" : ""}>페이지 높이 (px)</option><option value="chars" ${splitMode === "chars" ? "selected" : ""}>글자 수</option></select>`,
          ) +
          field("값", `<input id="splitValue" type="number" inputmode="numeric" min="50" max="20000" value="${splitMode === "height" ? splitHeight : splitChars}" aria-label="나누는 기준 값">`)) +
      '<button id="runSplit" class="divider-add">자동으로 나누기</button></div>';
  }
  if (t === "design") {
    if (!["layout", "bg", "text", "decor"].includes(designTab)) designTab = { title: "text", credit: "text" }[designTab] || "layout";
    let menu =
      '<div class="design-tabs">' +
      [
        ["layout", "배치"],
        ["bg", "배경"],
        ["text", "제목·출처"],
        ["decor", "장식"],
      ]
        .map(([k, n]) => '<button data-design-tab="' + k + '" class="' + (designTab === k ? "active" : "") + '">' + n + "</button>")
        .join("") +
      "</div>";
    html =
      menu +
      (designTab === "layout"
          ? sectionHTML("layout")
          : designTab === "bg"
            ? '<div class="group"><h3>배경색</h3>' + color("background", "배경색") + "</div>" + backgroundPanel()
          : designTab === "text"
              ? '<div class="group"><h3>제목</h3>' +
                textfield("title", "제목") +
                textfield("subtitle", "부제목") +
                select("titleMode", "스타일", [
                  ["basic", "기본"],
                  ["novel", "소설형"],
                  ["line", "구분선"],
                  ["label", "라벨"],
                  ["chapter", "챕터"],
                ]) +
                range("titleSize", "크기", 12, 80, 1) +
                select("titleAlign", "정렬", [
                  ["left", "왼쪽"],
                  ["center", "중앙"],
                  ["right", "오른쪽"],
                ]) +
                '</div><div class="group"><h3>출처</h3>' +
                textfield("credit", "직접 입력") +
                '<p class="hint">아래 책 정보를 채우면 직접 입력 대신 양식으로 표시돼요.</p>' +
                textfield("creditBook", "책 제목") +
                textfield("creditAuthor", "저자") +
                textfield("creditPublisher", "출판사") +
                textfield("creditPage", "쪽") +
                select("creditFormat", "표기 방식", [
                  ["book", "『제목』, 저자, 출판사, p.12"],
                  ["author", "저자, 『제목』(출판사), 12쪽"],
                  ["short", "— 저자, 『제목』"],
                ]) +
                select("creditMode", "스타일", [
                  ["basic", "기본"],
                  ["quote", "인용형"],
                  ["center", "중앙"],
                  ["line", "구분선"],
                  ["label", "라벨"],
                ]) +
                range("creditSize", "크기", 8, 40, 1) +
                "</div>"
              : '<div class="group"><h3>페이지 테두리</h3>' +
                range("border", "테두리", 0, 10, 1) +
                range("radius", "모서리", 0, 60, 1) +
                '</div><div class="group"><h3>페이지 번호</h3>' +
                textfield("pageLabel", "표시할 번호") +
                select("pageAlign", "번호 정렬", [
                  ["left", "왼쪽"],
                  ["center", "가운데"],
                  ["right", "오른쪽"],
                ]) +
                '</div><div class="group"><h3>서명 · 워터마크</h3>' +
                textfield("watermark", "표시할 글") +
                select("markPos", "위치", [
                  ["left", "왼쪽 아래"],
                  ["center", "가운데 아래"],
                  ["right", "오른쪽 아래"],
                ]) +
                '<p class="hint">SNS 아이디나 서명을 페이지 아래 구석에 작게 넣어요.</p></div>');
  }
  if (t === "theme")
    html =
      colorThemesHTML() +
      '<div class="group"><h3>완성형 조판' +
      help("글꼴·문단·제목·출처 모양을 한 번에 바꿔요. 색은 그대로 두니, 색은 위의 색상 테마에서 골라요. 원문과 사진도 그대로예요.") +
      '</h3><div class="theme-grid full-themes">' +
      [
        ["Default", "초기 설정", "처음 모양으로"],
        ["Literary", "Literary", "소설 · 첫 글자 크게, 들여쓰기"],
        ["Editorial", "Editorial", "잡지 · 2단, 굵은 제목"],
        ["Poem", "Poem", "시 · 가운데 정렬, 넉넉한 연 간격"],
        ["Quote", "Quote Card", "인용 카드 · 정사각형, 글자 자동 맞춤"],
        ["Archive", "Archive", "기록 · 고정폭, 라벨 제목"],
        ["Minimal", "Minimal", "깔끔 · 산세리프, 장식 없음"],
        ["Japanese", "Japanese", "일본어 · 세로쓰기"],
        ["Dialogue", "Dialogue", "대화 · 이름 박스"],
      ]
        .map(([k, n, d]) => `<button data-full-theme="${k}"><b>${n}</b><small>${d}</small></button>`)
        .join("") +
      "</div></div>";
  if (t === "dialogue") {
    html =
      range("dialoguePt", "대사 크기 (pt)", 6, 72, 0.5) +
      range("speakerPt", "이름 크기 (pt)", 6, 72, 0.5) +
      select("bilingualMode", "병기 대사", [
        ["both", "원문 + 한국어"],
        ["original", "원문만"],
        ["ko", "한국어만"],
      ]) +
      toggle("hideQuotes", "따옴표 숨기기") +
      toggle("hideParens", "괄호 숨기기") +
      speakerModePicker() +
      (s.speakerMode === "bubble" ? '<p class="hint">인물마다 말풍선 위치(왼쪽/오른쪽)는 인물 탭에서 정해요.</p>' : "") +
      (s.speakerMode === "script" ? '<p class="hint">이름은 왼쪽 칸에 왼쪽 정렬로, 대사는 그 오른쪽에 줄 맞춰 놓여요. 세로쓰기에서는 이름 위 / 대사 아래로 보여요.</p>' : "");
  }
  if (t === "characters") {
    detectSpeakers();
    html =
      "<p>문단을 선택해 화자를 지정하세요.</p>" +
      s.characters
        .map(
          (c) =>
            `<div class="char-card"><div class="char-head"><label class="char-icon" title="인물 아이콘 변경" style="border-radius:${avatarRadius(c)}">${c.avatar ? `<img src="${esc(mediaSrc(c.avatar))}" alt="">` : "＋"}<input type="file" accept="image/*" data-avatar="${esc(c.id)}" aria-label="인물 아이콘 변경"></label><input type="text" aria-label="인물 이름" data-char-name="${esc(c.id)}" value="${esc(c.name)}"><button data-remove="${esc(c.id)}" aria-label="인물 삭제">×</button></div><div class="char-colors"><label>이름색 <input type="color" data-name-color="${esc(c.id)}" value="${c.nameColor || c.color}"></label><label>대사색 <input type="color" data-char-color="${esc(c.id)}" value="${c.color}"></label></div><div class="char-shape"><span>아이콘 모양</span><select data-avatar-shape="${esc(c.id)}">${[
              ["circle", "원형"],
              ["square", "사각형"],
              ["rounded", "둥근 사각형"],
            ]
              .map(([v, n]) => `<option value="${v}" ${(c.avatarShape || "circle") === v ? "selected" : ""}>${n}</option>`)
              .join(
                "",
              )}</select></div><div class="char-shape"><span>말풍선 위치</span><select data-char-side="${esc(c.id)}"><option value="left" ${(c.side || "left") === "left" ? "selected" : ""}>왼쪽</option><option value="right" ${c.side === "right" ? "selected" : ""}>오른쪽</option></select></div>${c.avatar ? `<div class="char-actions"><button data-avatar-remove="${esc(c.id)}" aria-label="아이콘 삭제">사진 삭제</button><button data-avatar-hide="${esc(c.id)}" aria-pressed="${!!c.avatarHidden}">${c.avatarHidden ? "사진 표시" : "사진 숨기기"}</button></div>` : ""}</div>`,
        )
        .join("") +
      '<button id="addChar" style="width:100%">＋ 인물 추가</button>';
  }
  return html;
}
function panel() {
  let oldDetails = $("controls").querySelector("details");
  if (oldDetails) advancedOpen = oldDetails.open;
  let t = tab;
  document.querySelector(".shell").classList.toggle("source-mode", t === "source");
  $("panelTitle").innerHTML = `<span class="sec-no">03/</span> ${tabs.find((x) => x[0] === t)[1]}`;
  $("controls").innerHTML = panelHTML(t);
  syncRangeTracks();
  if ($("markColor")) $("markColor").value = markColor;
  if ($("textMarkColor")) $("textMarkColor").value = textMarkColor;
  if ($("markMode")) $("markMode").value = markMode;
  if ($("markOpacity")) $("markOpacity").value = markOpacity;
  document.querySelectorAll("[data-tab]").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  if (typeof updatePanelHint === "function") updatePanelHint();
}
// 탭 하나의 설정 화면 HTML (설정 찾기 색인도 이것으로 만든다)
function panelHTML(t) {
  let html = "";
  if (subTabs[t]) {
    let k = subTab[t];
    html =
      subMenu(t) +
      ({
        "type:font": () => sectionHTML("type"),
        "type:color": () => colorsPanel(),
        "type:marks": () => sectionHTML("marks"),
        "insert:photo": () => sectionHTML("images"),
        "insert:divider": () => dividerPanel(),
        "insert:html": () => htmlPanel(),
      })[t + ":" + k]?.() ?? sectionHTML("images");
  } else html = sectionHTML(t === "people" ? "characters" : t);
  return html;
}
async function readPhoto(file, maxSide = 1000) {
  let url = URL.createObjectURL(file);
  try {
    let im = new Image();
    im.src = url;
    await im.decode();
    let c = document.createElement("canvas"),
      f = Math.min(1, maxSide / Math.max(im.width, im.height));
    c.width = Math.max(1, Math.round(im.width * f));
    c.height = Math.max(1, Math.round(im.height * f));
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    let blob = (await new Promise((r) => c.toBlob(r, "image/webp", 0.8))) || (await new Promise((r) => c.toBlob(r, "image/png")));
    if (!blob) throw Error("사진 변환 실패");
    return { src: await storeMedia(blob), aspect: c.width / c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}
$("controls").addEventListener("change", async (e) => {
  let el = e.target;
  if (el.dataset.htmlEdit) {
    render();
    commit();
    return;
  }
  if (el.dataset.htmlWidth || el.dataset.dividerGap) {
    commit();
    return;
  }
  if (el.dataset.htmlAlign) {
    let b = htmlList().find((b) => b.id === el.dataset.htmlAlign);
    if (b) b.align = el.value;
    render();
    commit();
    return;
  }
  if (el.dataset.htmlAt) {
    let b = htmlList().find((b) => b.id === el.dataset.htmlAt);
    if (b) b.at = +el.value;
    render();
    panel();
    commit();
    return;
  }
  let divId = el.dataset.dividerKind || el.dataset.dividerAt;
  if (divId) {
    let d = dividerList().find((d) => d.id === divId);
    if (!d) return;
    if (el.dataset.dividerKind) d.kind = el.value;
    else d.at = +el.value;
    selectedDivider = d.id;
    render();
    panel();
    commit();
    return;
  }
  if (el.id === "splitMode") {
    splitMode = el.value;
    panel();
    return;
  }
  if (el.id === "splitValue") {
    let v = Math.round(+el.value);
    if (v >= 50) splitMode === "height" ? (splitHeight = v) : (splitChars = v);
    return;
  }
  if (el.id === "bgUpload") {
    if (!el.files[0]) return;
    try {
      if (!state.style.bgImage && (state.style.bgArea || "full") === "full") state.style.bgArea = "left";
      let ph = await readPhoto(el.files[0], 1600);
      state.style.bgImage = ph.src;
      state.style.bgAspect = ph.aspect;
    } catch (err) {
      notice("사진을 읽지 못했어요.");
      return;
    }
    render();
    panel();
    commit();
    return;
  }
  if (el.dataset.charSide) {
    let c = state.style.characters.find((c) => c.id === el.dataset.charSide);
    if (c) c.side = el.value;
    render();
    commit();
    return;
  }
  if (el.dataset.avatar || el.dataset.avatarShape || el.dataset.nameColor) {
    let c = state.style.characters.find((c) => c.id === (el.dataset.avatar || el.dataset.avatarShape || el.dataset.nameColor));
    if (!c) return;
    if (el.dataset.avatar) {
      if (!el.files[0]) return;
      try {
        let d = await readPhoto(el.files[0]);
        c.avatar = d.src;
      } catch (e) {
        notice("사진을 읽을 수 없어요.");
        return;
      }
    } else if (el.dataset.avatarShape) c.avatarShape = el.value;
    else c.nameColor = el.value;
    render();
    panel();
    commit();
    return;
  }
  if (el.id === "photoUpload" || el.id === "photoReplace") {
    try {
      for (let file of el.files) {
        let data = await readPhoto(file);
        let x = el.id === "photoReplace" ? photoList().find((x) => x.id === selectedPhoto) : null;
        if (x) Object.assign(x, data);
        else {
          let id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          (state.photos ||= []).push({
            ...data,
            id,
            at: activePara >= 0 ? activePara : -1,
            align: "center",
            width: 65,
            line: "none",
            border: 2,
            radius: 0,
            gap: 12,
            color: state.style.color,
          });
          selectedPhoto = id;
        }
      }
      render();
      panel();
      commit();
      notice("사진을 누르면 조절 핸들이 나타나요. 상하좌우로 드래그해 보이는 영역을 조절할 수 있어요.");
    } catch (err) {
      notice("사진을 읽지 못했어요.");
    }
    return;
  }
  let k = el.dataset.photoKey;
  if (k) {
    let x = photoList().find((x) => x.id === selectedPhoto);
    if (!x) return;
    x[k] = ["at", "width", "border", "radius", "gap"].includes(k)
      ? Math.max(+el.min || -1, Math.min(+el.max || 100000, +el.value))
      : el.value;
    if (k === "align" && el.value.startsWith("wrap")) {
      if (x.width > 60) x.width = 40;
      // 글 감싸기는 사진 '뒤에 오는' 문단이 옆으로 흐르는 방식 → 맨 아래에 있으면 감쌀 글이 없으므로 마지막 문단 앞으로
      let n = paraTotal();
      if (x.at < 0 || x.at >= n) {
        x.at = Math.max(0, n - 1);
        notice("글 감싸기는 사진 뒤에 오는 문단이 옆으로 흘러요. 사진을 " + (x.at + 1) + "번째 문단 앞으로 옮겼어요. 위/아래 버튼이나 끌어서 위치를 바꿀 수 있어요.");
      }
    }
    render();
    panel();
    commit();
  }
});
$("controls").addEventListener("click", (e) => {
  let helpEl = e.target.closest(".help");
  if (helpEl) {
    e.preventDefault();
    notice(helpEl.dataset.help);
    return;
  }
  let btn = e.target.closest("button");
  if (btn?.dataset.colorTheme !== undefined) {
    applyColorTheme(COLOR_THEMES[+btn.dataset.colorTheme]);
    render();
    panel();
    commit();
    notice(COLOR_THEMES[+btn.dataset.colorTheme].name + " 색상 테마를 적용했어요. 실행 취소(↶)로 되돌릴 수 있어요.");
    return;
  }
  if (btn?.dataset.canvas) {
    let [w, h] = btn.dataset.canvas.split("x").map(Number);
    state.style.width = w;
    if (h) {
      state.style.ratio = "custom";
      state.style.canvasHeight = h;
    } else state.style.ratio = "auto";
    render();
    panel();
    commit();
    return;
  }
  if (btn?.dataset.goto) {
    choose(btn.dataset.goto);
    return;
  }
  if (btn?.id === "addHtml") {
    let b = { id: newId(), at: activePara >= 0 ? activePara : -1, html: '<div style="border:1px solid currentColor;padding:10px 14px;border-radius:6px">여기에 HTML을 쓰세요</div>' };
    htmlList().push(b);
    selectedHtml = b.id;
    render();
    panel();
    commit();
    return;
  }
  if (btn?.dataset.htmlRemove) {
    state.htmlBlocks = htmlList().filter((b) => b.id !== btn.dataset.htmlRemove);
    render();
    panel();
    commit();
    notice("HTML 블록을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.");
    return;
  }
  if (btn?.dataset.swatch) {
    let f = btn.dataset.for,
      input = $("controls").querySelector(`input[type=color][data-key="${f}"]`) || $(f);
    if (input) {
      input.value = btn.dataset.swatch;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return;
  }
  if (btn?.dataset.colorReset) {
    state.style[btn.dataset.colorReset] = "";
    render();
    panel();
    commit();
    return;
  }
  if (btn?.id === "runSplit") {
    let v = $("splitValue");
    if (v) {
      let n = Math.round(+v.value);
      if (n >= 50) splitMode === "height" ? (splitHeight = n) : (splitChars = n);
    }
    runAutoSplit();
    return;
  }
  if (btn?.id === "artAuto") {
    let st = state.style;
    if ((st.bgArea === "left" || st.bgArea === "right") && st.bgSizeMode === "manual")
      st.width = st.bgAutoWidth || Math.round(st.width * (1 - (st.bgSize ?? 45) / 100));
    st.bgSizeMode = "auto";
    render();
    panel();
    commit();
    return;
  }
  if (btn?.id === "bgRemove") {
    state.style.bgImage = "";
    render();
    panel();
    commit();
    notice("배경 사진·삽화를 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.");
    return;
  }
  if (btn?.id === "addDivider") {
    let d = addDivider(activePara >= 0 ? activePara : -1);
    render();
    panel();
    commit();
    notice((d.at >= 0 ? d.at + 1 + "번째 문단 앞에" : "본문 맨 아래에") + " 구분선을 추가했어요.");
    return;
  }
  if (btn?.dataset.dividerRemove) {
    state.dividers = dividerList().filter((d) => d.id !== btn.dataset.dividerRemove);
    render();
    panel();
    commit();
    notice("구분선을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.");
    return;
  }
  if (btn?.dataset.photoArt) {
    // 사진을 페이지 한쪽을 꽉 채우는 삽화 칸으로 바꾼다 (글은 반대쪽에)
    let x = photoList().find((x) => x.id === selectedPhoto);
    if (!x) return;
    Object.assign(state.style, { bgImage: x.src, bgArea: btn.dataset.photoArt, bgFit: "cover", bgPos: "center", bgSizeMode: "auto", bgAspect: x.crop || x.aspect || 0 });
    state.photos = photoList().filter((p) => p.id !== x.id);
    selectedPhoto = null;
    choose("art");
    render();
    commit();
    notice("사진을 " + (btn.dataset.photoArt === "left" ? "왼쪽" : "오른쪽") + " 삽화로 옮겼어요. 글은 그대로 두고 사진 비율대로 옆에 붙였어요.");
    return;
  }
  if (btn?.dataset.photoMove) {
    let x = photoList().find((x) => x.id === selectedPhoto),
      n = paraTotal();
    if (!x) return;
    let pos = x.at < 0 || x.at >= n ? n : x.at;
    pos = Math.max(0, Math.min(n, pos + Number(btn.dataset.photoMove)));
    x.at = pos >= n ? -1 : pos;
    render();
    panel();
    commit();
    return;
  }
  let id = e.target.dataset.photoSelect;
  if (id) {
    selectedPhoto = id;
    render();
    panel();
  }
  if (e.target.id === "photoResetCrop") {
    let x = photoList().find((x) => x.id === selectedPhoto);
    if (x) {
      delete x.crop;
      render();
      panel();
      commit();
    }
  }
  if (e.target.id === "photoDelete") {
    state.photos = photoList().filter((x) => x.id !== selectedPhoto);
    selectedPhoto = null;
    render();
    panel();
    commit();
    notice("사진을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.");
  }
});
function choose(t) {
  // 탭을 바꿔도 보던 화면 위치는 그대로 둔다 (원문 탭만 입력란이 보이도록 이동)
  let y = window.scrollY,
    settingsTop = document.querySelector(".settings").getBoundingClientRect().top + y,
    previewH = document.querySelector(".preview").offsetHeight;
  let route = tabRoute[t];
  if (route) {
    t = route[0];
    if (t === "design") designTab = route[1];
    else if (route[1]) subTab[t] = route[1];
  }
  tab = t;
  $("source").classList.toggle("mobile-open", t === "source");
  panel();
  if (t === "source" && innerWidth <= 760) {
    $("source").scrollIntoView({ block: "nearest" });
    $("text").focus({ preventScroll: true });
  } else if (innerWidth <= 760) {
    // 설정 영역을 보던 중이면 새 탭 설정이 고정된 미리보기 바로 아래에서 시작하게, 아니면 위치 그대로
    let target = Math.max(0, settingsTop - previewH);
    window.scrollTo(0, y > target ? target : y);
  }
}
// 탭 아이콘: 네모 칸 안의 선 그림
const TAB_ICONS = {
  source: '<path d="M4 2h7l3 3v11H4zM7 8h5M7 11h5M7 14h3"/>',
  theme: '<circle cx="9" cy="9" r="6.5"/><path d="M9 2.5v13A6.5 6.5 0 0 0 9 2.5z" fill="currentColor"/>',
  type: '<path d="M3 15 8 3h2l5 12M5.5 10h7"/>',
  paragraph: '<path d="M3 4h12M3 8h12M3 12h12M3 16h7"/>',
  dialogue: '<path d="M3 3h12v9H8l-4 3v-3H3z"/>',
  people: '<circle cx="9" cy="6" r="3"/><path d="M3 16c0-3.3 2.7-5 6-5s6 1.7 6 5"/>',
  insert: '<rect x="2.5" y="3.5" width="13" height="11"/><path d="m2.5 12 4-4 3 3 2-2 4 4"/>',
  design: '<rect x="2.5" y="2.5" width="13" height="13"/><path d="M2.5 7h13M7 7v8.5"/>',
};
const tabTile = ([k, n]) =>
  `<button data-tab="${k}"><span class="tab-ico"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">${TAB_ICONS[k] || ""}</svg></span><span class="tab-name">${n}</span></button>`;
$("nav").innerHTML = tabs.map(tabTile).join("");
$("mobiletabs").innerHTML = tabs.map(tabTile).join("");
document.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => choose(b.dataset.tab)));
$("controls").addEventListener("input", (e) => {
  let el = e.target,
    k = el.dataset.key;
  if (el.id === "markColor") markColor = el.value;
  if (el.id === "markMode") markMode = el.value;
  if (el.id === "markOpacity") markOpacity = Number(el.value);
  if (el.id === "textMarkColor") textMarkColor = el.value;
  // 글자를 선택해 둔 상태면 형광펜·글자색을 바꾸는 즉시 적용 (선택은 유지)
  if (["markColor", "markMode", "markOpacity"].includes(el.id)) {
    if (selection) markSelection("highlight", true);
    else if (activeHighlight) {
      let list = highlightsIn(activeHighlight);
      if (!list.length) activeHighlight = null;
      for (let m of list) Object.assign(m, { color: markColor, mode: markMode, opacity: markOpacity });
      if (list.length) render();
    }
  }
  if (selection && el.id === "textMarkColor") markSelection("color", true);
  if (k) {
    let v = el.type === "checkbox" ? el.checked : el.type === "number" || el.type === "range" ? Number(el.value) : el.value;
    if (el.type === "number" && (el.value === "" || v < Number(el.min) || v > Number(el.max))) return;
    change(k, v);
    document.querySelectorAll(`[data-key="${k}"]`).forEach((a) => {
      if (a !== el) a.value = v;
    });
    // 다른 칸의 활성/표시 여부를 바꾸는 설정은 패널을 바로 다시 그린다 (흐림 표시가 남지 않게)
    if (["columns", "writing", "ratio", "speakerMode", "bgArea", "bgSizeMode", "valign", "autoFit", "bgDimColor"].includes(k)) panel();
    let label = document.querySelector(`[data-color-label="${k}"]`);
    if (label) label.textContent = v;
  }
  if (el.dataset.dividerGap) {
    let d = dividerList().find((d) => d.id === el.dataset.dividerGap);
    if (d) {
      d.gap = +el.value;
      el.nextElementSibling.textContent = el.value + "px";
      render();
    }
    return;
  }
  if (el.dataset.htmlWidth) {
    let b = htmlList().find((b) => b.id === el.dataset.htmlWidth);
    if (b) {
      b.width = +el.value;
      el.nextElementSibling.textContent = el.value + "%";
      render();
    }
    return;
  }
  if (el.dataset.htmlEdit) {
    let b = htmlList().find((b) => b.id === el.dataset.htmlEdit);
    if (b) {
      b.html = el.value;
      selectedHtml = b.id;
      clearTimeout(el._t);
      el._t = setTimeout(render, 150);
    }
    return;
  }
  if (el.dataset.photoKey === "width" && el.type === "range") {
    let x = photoList().find((x) => x.id === selectedPhoto);
    if (x) {
      x.width = +el.value;
      $("controls").querySelector('input[type=number][data-photo-key="width"]').value = el.value;
      render();
    }
    return;
  }
  if (el.dataset.charColor) {
    let c = state.style.characters.find((c) => c.id === el.dataset.charColor);
    c.color = el.value;
    render();
    commit();
  }
  if (el.dataset.charName) {
    state.style.characters.find((c) => c.id === el.dataset.charName).name = el.value;
    commit();
  }
  if (el.dataset.dialogue !== undefined) {
    state.assign[el.dataset.dialogue] = el.value;
    render();
    commit();
  }
});
$("controls").addEventListener("change", async (e) => {
  if (e.target.id === "fontUpload") {
    let file = e.target.files[0];
    if (!file) return;
    try {
      let f = { id: "LocalFont" + Date.now(), name: file.name, data: await file.arrayBuffer() };
      await loadCustom(f);
      let db = await fontDB;
      if (db) db.transaction("fonts", "readwrite").objectStore("fonts").put(f);
      change("font", f.id);
      panel();
      notice("폰트 추가됨");
    } catch (err) {
      notice("폰트를 읽을 수 없습니다");
    }
    return;
  }
  if (e.target.dataset.charName) {
    panel();
    render();
  }
  if (e.target.type === "number") panel();
  if (["markColor", "markMode", "markOpacity", "textMarkColor"].includes(e.target.id)) commit();
});
$("controls").addEventListener("mousedown", (e) => {
  if (e.target.closest("[data-mask],[data-mark]")) e.preventDefault();
});
$("controls").addEventListener("click", (e) => {
  let hide = e.target.closest("[data-avatar-hide]");
  if (hide) {
    let c = state.style.characters.find((c) => c.id === hide.dataset.avatarHide);
    if (c) c.avatarHidden = !c.avatarHidden;
    render();
    panel();
    commit();
    return;
  }
  let av = e.target.closest("[data-avatar-remove]");
  if (av) {
    let c = state.style.characters.find((c) => c.id === av.dataset.avatarRemove);
    if (c) {
      delete c.avatar;
      delete c.avatarHidden;
    }
    render();
    panel();
    commit();
    return;
  }
  let b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.speakerMode) {
    state.style.speakerMode = b.dataset.speakerMode;
    render();
    panel();
    commit();
    return;
  }
  if (b.dataset.fullTheme) {
    if (b.dataset.fullTheme === "Default") {
      // 초기 설정 조판: 조판·색·장식만 처음으로. 글꼴·크기 탭 설정, 글 내용(제목·출처), 인물, 삽화 사진은 그대로
      let keep = new Set([...FONT_KEYS, "color", "background", "quoteColor", "parenColor", "title", "subtitle", "credit", "creditBook", "creditAuthor", "creditPublisher", "creditPage", "pageLabel", "watermark", "characters", "bgImage", "bgAspect", "bgArea", "bgSizeMode", "bgSize", "bgHeight", "bgFit", "bgPos", "bgDim", "bgDimColor", "bgAutoWidth"]);
      for (let k of Object.keys(defaults)) if (!keep.has(k)) state.style[k] = clone(defaults[k]);
      panel();
      render();
      commit();
      notice("초기 조판으로 돌아왔어요. 글꼴·크기와 색은 그대로 뒀어요.");
      return;
    }
    let themes = {
      // 조판은 모양만 바꾼다 (색은 색상 테마에서)
      Literary: { font: '"Noto Serif KR", serif', bodyMode: "dropcap", indent: 18, align: "justify", titleMode: "novel" },
      Editorial: { font: "Pretendard, sans-serif", titleMode: "line", titleSize: 42, columns: 2, align: "justify" },
      Poem: { font: '"Nanum Myeongjo", serif', align: "center", titleAlign: "center", paragraph: 30, creditMode: "center" },
      Quote: { font: '"Gowun Batang", serif', ratio: "1:1", valign: "center", align: "center", titleAlign: "center", padding: 80, creditMode: "center", autoFit: true },
      Archive: { font: "monospace", titleMode: "label", creditMode: "line" },
      Minimal: { font: "Pretendard, sans-serif", border: 0, creditMode: "line" },
      Japanese: { font: '"Noto Serif JP", serif', writing: "vertical" },
      Dialogue: { speakerMode: "box", font: "Pretendard, sans-serif" },
    };
    Object.assign(
      state.style,
      // 앞서 고른 조판의 모양이 남지 않게 배치 값을 먼저 기본으로
      { columns: 1, writing: "horizontal", bodyMode: "normal", titleMode: "basic", creditMode: "basic", align: defaults.align, titleAlign: defaults.titleAlign, indent: defaults.indent, paragraph: defaults.paragraph, ratio: defaults.ratio, valign: defaults.valign, padding: defaults.padding, autoFit: false },
      themes[b.dataset.fullTheme],
      themes[b.dataset.fullTheme]?.font ? { fontEn: "", fontJp: "" } : {},
    );
    panel();
    render();
    commit();
    notice("조판을 바꿨어요. 색은 그대로예요.");
    return;
  }
  if (b.dataset.subTab) {
    let [t, k] = b.dataset.subTab.split(":");
    subTab[t] = k;
    panel();
    return;
  }
  if (b.dataset.designTab) {
    designTab = b.dataset.designTab;
    panel();
    return;
  }
  if (b.dataset.fontTab) {
    fontTab = b.dataset.fontTab;
    panel();
    return;
  }
  if (b.dataset.mark !== undefined) {
    markSelection(b.dataset.mark);
    return;
  }
  if (b.dataset.mask !== undefined) {
    maskSelection(b.dataset.mask);
    return;
  }
  if (b.dataset.layoutTheme) {
    let t = b.dataset.layoutTheme;
    Object.assign(
      state.style,
      t === "book"
        ? { indent: 22, align: "justify", background: "#f4efe4", color: "#34312b" }
        : t === "night"
          ? { background: "#252c35", color: "#e8e8e0" }
          : { indent: 0, align: "left", background: defaults.background, color: defaults.color },
    );
    panel();
    render();
    commit();
    return;
  }
  if (b.dataset.themeBg) {
    state.style.background = b.dataset.themeBg;
    state.style.color = b.dataset.themeFg;
    panel();
    render();
    commit();
    return;
  }
  if (b.dataset.step && e.detail === 0) {
    // 키보드로 누른 경우 (마우스·터치는 pointerdown에서 처리)
    stepValue(b.dataset.step, +b.dataset.dir);
    commit();
    return;
  }
  if (b.id === "addChar") {
    state.style.characters.push({ id: Date.now().toString(36), name: "인물 " + (state.style.characters.length + 1), color: "#738969" });
    panel();
    commit();
  }
  if (b.dataset.remove) {
    state.style.characters = state.style.characters.filter((c) => c.id !== b.dataset.remove);
    Object.keys(state.assign).forEach((k) => {
      if (state.assign[k] === b.dataset.remove) delete state.assign[k];
    });
    panel();
    render();
    commit();
    notice("인물을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.");
  }
});

/* −/+ 버튼: 한 번 누르면 한 칸, 길게 누르면 계속 바뀐다. 누르는 동안은 패널을 다시 그리지 않아 버튼이 사라지지 않음 */
function stepValue(k, dir) {
  let el = $("controls").querySelector('input[type=range][data-key="' + k + '"]');
  if (!el) return;
  let step = Number(el.step) || 1,
    cur = Number(el.value),
    v = Math.max(Number(el.min), Math.min(Number(el.max), Math.round((cur + dir * step) / step) * step));
  v = Number(v.toFixed(4));
  state.style[k] = v;
  $("controls")
    .querySelectorAll(`[data-key="${k}"]`)
    .forEach((a) => (a.value = v));
  syncRangeTracks();
  render();
}
let stepTimer = null;
function stopStepping() {
  if (!stepTimer) return;
  clearTimeout(stepTimer);
  clearInterval(stepTimer);
  stepTimer = null;
  commit();
}
$("controls").addEventListener("pointerdown", (e) => {
  let b = e.target.closest("[data-step]");
  if (!b || e.button !== 0) return;
  e.preventDefault();
  let k = b.dataset.step,
    dir = +b.dataset.dir;
  stepValue(k, dir);
  stopStepping();
  stepTimer = setTimeout(() => (stepTimer = setInterval(() => stepValue(k, dir), 70)), 420);
});
["pointerup", "pointercancel", "pointerleave"].forEach((t) => $("controls").addEventListener(t, stopStepping, true));
window.addEventListener("blur", stopStepping);
/* 맞춤법: 브라우저 내장 검사. 켜는 순간 이미 쓴 글 전체를 다시 검사하게 하고, 켠 상태를 기억한다 */
function setSpell(on, quiet) {
  let t = $("text"),
    a = t.selectionStart,
    b = t.selectionEnd,
    v = t.value;
  t.lang = "ko";
  t.spellcheck = on;
  t.setAttribute("autocorrect", on ? "on" : "off");
  t.setAttribute("autocapitalize", "off");
  // 값을 다시 넣으면 브라우저가 기존 글 전체를 다시 검사한다 (입력 이벤트는 일어나지 않음)
  t.value = "";
  t.value = v;
  try {
    t.setSelectionRange(a, b);
  } catch (e) {}
  $("spell").textContent = "맞춤법 " + (on ? "ON" : "OFF");
  $("spell").classList.toggle("active", on);
  try {
    localStorage.setItem("excerpt-spell", on ? "1" : "0");
  } catch (e) {}
  if (quiet) return;
  t.focus({ preventScroll: true });
  notice(
    on
      ? "브라우저 맞춤법 검사를 켰어요. 틀린 곳에 빨간 밑줄이 생기고, 누르거나 오른쪽 클릭하면 고칠 말이 나와요. 한국어 사전이 없는 브라우저(아이폰 등)에서는 밑줄이 안 나올 수 있어요 — 그럴 땐 '검사기 ↗'를 써 보세요."
      : "맞춤법 검사를 껐어요.",
  );
}
$("spell").onclick = () => setSpell(!$("text").spellcheck);
try {
  if (localStorage.getItem("excerpt-spell") === "1") setSpell(true, true);
} catch (e) {}
// 외부 검사기: 사용자가 확인한 경우에만 원문(또는 선택한 부분)을 복사하고 나라 맞춤법 검사기를 연다
$("speller").onclick = async () => {
  let t = $("text"),
    picked = t.selectionEnd > t.selectionStart ? t.value.slice(t.selectionStart, t.selectionEnd) : t.value;
  if (!picked.trim()) {
    notice("검사할 원문이 없어요.");
    return;
  }
  if (!confirm("원문" + (picked.length < t.value.length ? "에서 선택한 부분" : "") + "을 복사하고 나라 맞춤법 검사기를 새 창으로 열까요?\n붙여넣은 글은 그 사이트로 전송돼요.")) return;
  let w = window.open("https://nara-speller.co.kr/speller/", "_blank", "noopener");
  try {
    await navigator.clipboard.writeText(picked);
    notice("원문을 복사했어요. 열린 검사기 입력칸에 붙여넣으세요. 고친 글은 다시 이 원문 칸에 붙여넣으면 서식이 최대한 유지돼요.");
  } catch (e) {
    notice("복사가 막혀 있어요. 원문 칸에서 직접 복사해 붙여넣어 주세요.");
  }
  if (!w) notice("팝업이 막혀서 새 창을 열지 못했어요. 브라우저에서 팝업을 허용해 주세요.");
};
$("text").value = state.text;
