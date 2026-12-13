/* cha EXCERPT EDITOR — 상태·저장·서식·글꼴·사진 저장소
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
const $ = (id) => document.getElementById(id),
  clone = (x) => JSON.parse(JSON.stringify(x));
const defaults = {
  titleMode: "basic",
  titleSize: 32,
  titleAlign: "left",
  subtitle: "",
  creditMode: "basic",
  creditSize: 14,
  ornament: "none",
  ornamentAt: -1,
  pageAlign: "center",
  pageLabel: "",
  bilingualMode: "both",
  hideQuotes: false,
  hideParens: false,
  bodyMode: "normal",
  columns: 1,
  columnGap: 32,
  writing: "horizontal",
  verticalHeight: 640,
  font: "serif",
  baseFont: "serif",
  fontEn: "", // 영어 글꼴 (영문자에만)
  fontJp: "", // 일본어 글꼴 (가나·한자에만)
  size: 22,
  spacing: 0,
  line: 1.8,
  widthScale: 100,
  word: 0,
  paragraph: 16,
  indent: 0,
  dialogueIndent: 24,
  dialogueGap: 0,
  align: "left",
  wordBreak: "char",
  color: "#252a23",
  background: "#f8f8f1",
  width: 720,
  padding: 56,
  top: 56,
  bottom: 56,
  border: 0,
  radius: 0,
  bold: false,
  weight: 400,
  accentColor: "#b5543a",
  // 다음에 칠할 형광펜·글자색 '펜' (고른 색이 새로고침·프리셋·백업에도 남도록 모양 설정에 둔다)
  penColor: "#f2d76b",
  penOpacity: 0.65,
  penMode: "full",
  penText: "#b4442f",
  italic: false,
  title: "",
  credit: "",
  dialogueSize: 100,
  speakerSize: 100,
  dialoguePx: null, // 대사·이름 크기 (px, 본문 글자 크기와 같은 단위). 비어 있으면 본문 크기를 따른다
  speakerPx: null,
  speakerMode: "inline",
  ratio: "auto",
  valign: "center",
  autoFit: false, // 정해진 캔버스에서 글이 넘치면 글자 크기를 자동으로 줄이기
  quoteColor: "",
  parenColor: "",
  parenSize: 100,
  tcy: false,
  creditBook: "",
  creditAuthor: "",
  creditPublisher: "",
  creditPage: "",
  creditFormat: "book",
  bgImage: "",
  bgDim: 45,
  bgDimColor: "",
  canvasHeight: 1350,
  bgArea: "full",
  bgSizeMode: "auto",
  bgAspect: 0,
  bgAutoWidth: 0,
  bgSize: 45,
  bgHeight: 320,
  bgFit: "cover",
  bgPos: "center",
  watermark: "",
  markPos: "right",
  characters: [
    { id: "a", name: T("인물 1"), color: "#527b9e" },
    { id: "b", name: T("인물 2"), color: "#8b659c" },
  ],
};// 나중에 생긴 기본값 중, 그 전에 저장한 작업의 모양은 바꾸지 않도록 '그때의 값'으로 채우는 것들
const LEGACY_STYLE = { dialogueIndent: 0 };
function withDefaults(st) {
  st = st && typeof st === "object" ? st : null;
  let out = { ...defaults, ...(st || {}) };
  if (st) for (let [k, v] of Object.entries(LEGACY_STYLE)) if (!(k in st)) out[k] = v;
  return normalizeSizes(out);
}

const sample =
  "“……왜, 갑자기 그런 말을 해?”\n\n그는 느릿하게 눈을 깜빡였다.\n\n“그냥.”\n\n짧은 대답이었다. 하지만 이상하게도, 그 한마디가 오래도록 가슴에 남았다.";
let state = { text: "", style: clone(defaults), assign: {}, dark: false },
  presets = [],
  tab = "type",
  zoom = 1,
  history = [],
  future = [],
  lastSnapshot = "",
  saveTimer;
try {
  let saved = JSON.parse(localStorage.getItem("excerpt-workspace-v1"));
  if (saved) state = { ...state, ...saved, style: withDefaults(saved.style) };
  if (state.text === sample) state.text = "";
  presets = JSON.parse(localStorage.getItem("excerpt-presets-v1")) || [];
} catch (e) {}
// 예전 버전의 '구분선 1개' 설정을 여러 구분선 목록으로 옮긴다 (한 번만)
if (!Array.isArray(state.dividers)) {
  state.dividers = [];
  if (state.style.ornament && state.style.ornament !== "none")
    state.dividers.push({ id: "d" + Date.now().toString(36), at: +state.style.ornamentAt >= 0 ? +state.style.ornamentAt : -1, kind: state.style.ornament });
}
const tabs = [
  ["source", T("원문"), "▤"],
  ["theme", T("테마"), "◐"],
  ["type", T("글자"), "Aa"],
  ["paragraph", T("문단"), "≡"],
  ["dialogue", T("대사"), "“”"],
  ["people", T("인물"), "♙"],
  ["insert", T("삽입"), "▧"],
  ["design", T("디자인"), "◇"],
];
/* 내용이 많은 탭은 위에 세부 탭을 두어 한 번에 한 묶음만 보여준다 (세로 스크롤을 짧게) */
const subTabs = {
  type: [["font", T("글꼴·크기")], ["marks", T("부분 서식")]],
  insert: [["photo", T("사진")], ["divider", T("구분선")], ["html", "HTML"]],
};
let subTab = { type: "font", insert: "photo" };
// 다른 곳에서 부르는 이름 → [탭, 세부 탭]
const tabRoute = {
  marks: ["type", "marks"],
  colors: ["type", "font"],
  characters: ["people"],
  art: ["design", "bg"],
  background: ["design", "bg"],
  images: ["insert", "photo"],
  divider: ["insert", "divider"],
  html: ["insert", "html"],
  layout: ["design", "layout"],
};
function subMenu(t) {
  return (
    '<div class="design-tabs sub-tabs">' +
    subTabs[t].map(([k, n]) => `<button type="button" data-sub-tab="${t}:${k}" class="${subTab[t] === k ? "active" : ""}">${n}</button>`).join("") +
    "</div>"
  );
}
function notice(t) {
  let msg = $("catMessage"),
    station = msg.parentElement;
  msg.textContent = t;
  msg.hidden = false;
  station.classList.add("speaking");
  let dialog = document.querySelector("dialog[open]");
  document.querySelectorAll(".cat-dialog-notice").forEach((x) => x.remove());
  if (dialog) {
    let n = document.createElement("div");
    n.className = "cat-dialog-notice";
    n.setAttribute("role", "status");
    n.append(station.querySelector("svg").cloneNode(true), document.createTextNode(t));
    dialog.append(n);
  }
  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => {
    msg.hidden = true;
    station.classList.remove("speaking");
    document.querySelectorAll(".cat-dialog-notice").forEach((x) => x.remove());
  }, 4200);
}
function persist() {
  try {
    localStorage.setItem("excerpt-workspace-v1", JSON.stringify(state));
    localStorage.setItem("excerpt-presets-v1", JSON.stringify(presets));
    $("status").textContent = T("브라우저에 자동 저장됨");
    persist.warned = false;
    if (typeof archiveAutosave === "function") archiveAutosave();
  } catch (e) {
    $("status").textContent = T("저장 공간 부족 · 자동 저장 안 됨");
    if (!persist.warned) notice(T("브라우저 저장 공간이 부족해 자동 저장이 멈췄어요. 보관함에서 백업 파일을 만들어 두고, 쓰지 않는 발췌를 지워 주세요."));
    persist.warned = true;
  }
}
// typing: 원문을 이어서 치는 중이면(1초 안) 되돌리기 한 칸으로 묶는다 (↶가 한 글자씩 되돌아가지 않게)
let lastCommitTyping = 0;
// 되돌리기 기록에는 화면 밝기(라이트/다크)를 넣지 않는다 — 문서가 아니라 화면 설정
function snapshot() {
  let { dark, ...rest } = state;
  return JSON.stringify(rest);
}
function commit(typing = false) {
  let s = snapshot();
  if (s !== lastSnapshot) {
    let now = Date.now(),
      merge = typing && now - lastCommitTyping < 1000 && history.length;
    if (lastSnapshot && !merge) history.push(lastSnapshot);
    if (history.length > 80) history.shift();
    lastSnapshot = s;
    future = [];
    lastCommitTyping = typing ? now : 0;
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 250);
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
}
function restore(s) {
  let dark = state.dark;
  state = JSON.parse(s);
  if ("dark" in state) dark = state.dark;
  state.dark = dark;
  lastSnapshot = snapshot();
  $("text").value = state.text;
  document.body.classList.toggle("dark", state.dark);
  render();
  panel();
  persist();
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
}
function change(k, v) {
  if (k === "font") {
    let lang = fontTab === "en" || fontTab === "jp" ? fontTab : null,
      cur = langFonts(state.style);
    captureSelection();
    if (selection) {
      // 고른 글자만 바꿀 때는 그 글자 전체를 고른 글꼴로
      applyPartialFont(lang ? (v ? `"${v}", ${cur.base}` : null) : v);
      return;
    }
    // 영어·일본어 글꼴은 따로 기억하고, 본문 글꼴(font)은 늘 한국어 글꼴
    state.style.fontEn = lang === "en" ? v : cur.en;
    state.style.fontJp = lang === "jp" ? v : cur.jp;
    if (lang) v = cur.base;
    state.style.baseFont = v;
  }
  if (k === "weight") v = Number(v);
  state.style[k] = v;
  if (k === "weight") state.style.bold = false; // 굵기를 고르면 예전 '굵게' 켜기는 끈다
  noteRecentSetting(k);
  render();
  commit();
  if (typeof refreshChanged === "function") refreshChanged();
  if (k === "font")
    document.fonts
      ?.load(`${state.style.size}px ${v}`)
      .then(render)
      .catch(() => {});
}
/* 최근에 바꾼 설정 (설정 찾기 칸이 비어 있을 때 먼저 보여준다) — 이 브라우저에만 */
const RECENT_KEY = "excerpt-recent-settings";
function recentSettings() {
  try {
    let v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(v) ? v.filter((k) => typeof k === "string") : [];
  } catch (e) {
    return [];
  }
}
function noteRecentSetting(k) {
  if (!k || ["text", "characters", "title", "subtitle", "credit", "watermark"].includes(k)) return;
  let list = [k, ...recentSettings().filter((x) => x !== k)].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch (e) {}
}
/* 기본값과 달라졌는지 (바뀐 설정 점 표시) */
function settingChanged(k) {
  let s = state.style;
  if (k === "weight") return bodyWeight(s) !== 400;
  if (k === "font") return (s.font || "") !== (defaults.font || "") || !!s.fontEn || !!s.fontJp;
  let a = s[k] ?? defaults[k] ?? null,
    b = defaults[k] ?? null;
  if (typeof a === "number" || typeof b === "number") return Number(a) !== Number(b);
  if (a === "" && b == null) return false;
  return JSON.stringify(a) !== JSON.stringify(b);
}
function resetSetting(k) {
  if (k === "weight") {
    Object.assign(state.style, { weight: 400, bold: false });
    return;
  }
  if (k === "font") {
    Object.assign(state.style, { font: defaults.font, baseFont: defaults.baseFont ?? defaults.font, fontEn: "", fontJp: "" });
    return;
  }
  state.style[k] = structuredClone(defaults[k] ?? "");
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function matches() {
  return [...state.text.matchAll(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"\n]*"/g)];
}
function oldSegments() {
  let out = [],
    pos = 0;
  matches().forEach((m, i) => {
    if (m.index > pos) out.push({ text: state.text.slice(pos, m.index), color: state.style.color });
    let c = state.style.characters.find((c) => c.id === state.assign[i]);
    out.push({ text: m[0], color: c?.color || state.style.quoteColor || state.style.color });
    pos = m.index + m[0].length;
  });
  if (pos < state.text.length) out.push({ text: state.text.slice(pos), color: state.style.color });
  return out;
}
// 한국어 글꼴: 명조 / 고딕 / 기기 기본·기타로 묶어 보여준다
const KOREAN_GROUPS = [
  [
    T("명조 · 바탕"),
    [
      ['"KoPubWorld Batang", serif', T("KoPubWorld 바탕")],
      ['"Noto Serif KR", serif', "Noto Serif KR"],
      ['"Nanum Myeongjo", serif', T("나눔명조")],
      ['"Gowun Batang", serif', T("고운바탕")],
      ["RIDIBatang, serif", T("리디바탕")],
      ["Chosunilbo_myungjo, serif", T("조선일보명조")],
      ["MaruBuri, serif", T("마루부리")],
      ["SeoulHangang, serif", T("서울한강체")],
      ['"Iropke Batang", serif', T("이롭게바탕체")],
    ],
  ],
  [
    T("고딕 · 돋움"),
    [
      ["Pretendard, sans-serif", "Pretendard"],
      ['"KoPubWorld Dotum", sans-serif', T("KoPubWorld 돋움")],
      ['"Noto Sans KR", sans-serif', "Noto Sans KR"],
      ['"Nanum Gothic", sans-serif', T("나눔고딕")],
      ['"Gowun Dodum", sans-serif', T("고운돋움")],
      ["Presentation, sans-serif", T("프리젠테이션")],
    ],
  ],
  [
    T("기기 기본 · 기타"),
    [
      ["serif", T("기기 기본 명조")],
      ["sans-serif", T("기기 기본 고딕")],
      ["monospace", T("고정폭")],
    ],
  ],
];
const fontOptions = KOREAN_GROUPS.flatMap(([, l]) => l);
let currentPage = 0;
function pageRanges() {
  let count = state.text.split(/\n\n+/).length;
  let breaks = [0, ...(state.pageBreaks || []).filter((x) => x > 0 && x < count).sort((a, b) => a - b), count];
  return breaks.slice(0, -1).map((a, i) => [a, breaks[i + 1]]);
}
function updatePages() {
  let n = pageRanges().length;
  $("undoBreak").disabled = n < 2;
  $("pageStatus").textContent = currentPage + 1 + " / " + n;
  $("prevPage").disabled = currentPage === 0;
  $("nextPage").disabled = currentPage >= n - 1;
}
function toggleBreak(i) {
  if (i === 0) return;
  let b = state.pageBreaks || [];
  state.pageBreaks = b.includes(i) ? b.filter((x) => x !== i) : [...b, i];
  // 그 문단이 들어 있는 장으로 넘어가서 보여준다 (새 장이면 새 장, 합치면 합친 장)
  let pg = pageRanges().findIndex(([a, z]) => i >= a && i < z);
  if (pg >= 0) currentPage = pg;
  render();
  let area = document.querySelector(".previewarea");
  if (area && !b.includes(i)) area.scrollTop = 0;
  commit();
  notice((b.includes(i) ? T("페이지를 합쳤어요.") : T("새 페이지를 나눴어요.")) + T` 총 ${pageRanges().length}페이지`);
}
function deletePara(i) {
  movePara(i, -1);
  notice(T("문단을 삭제했어요. 실행 취소로 복구할 수 있어요."));
}
function movePara(from, to) {
  let parts = state.text.split(/(\n\n+)/),
    rows = [],
    offset = 0;
  for (let i = 0; i < parts.length; i += 2) {
    rows.push({ text: parts[i], start: offset, sep: parts[i + 1] || "", idx: i / 2 });
    offset += parts[i].length + (parts[i + 1] || "").length;
  }
  if (from === to || to < -1 || to >= rows.length) return;
  let oldMatches = matches(),
    oldAssign = state.assign || {},
    oldPara = state.paraAssign || {},
    oldMarks = state.marks || [],
    oldMasks = state.masks || [],
    oldBreaks = state.pageBreaks || [];
  let [row] = rows.splice(from, 1);
  if (to >= 0) rows.splice(to, 0, row);
  else {
    for (let x of [...(state.photos || []), ...dividerList(), ...htmlList()]) if (x.at > from) x.at--;
  }
  let next = "",
    pa = {},
    ma = [],
    ms = [],
    br = [],
    qa = {},
    q = 0;
  rows.forEach((r, i) => {
    let at = next.length;
    next += r.text + (i < rows.length - 1 ? "\n\n" : "");
    if (oldPara[r.idx]) pa[i] = oldPara[r.idx];
    if (oldBreaks.includes(r.idx) && i > 0) br.push(i);
    for (let [src, dst] of [
      [oldMarks, ma],
      [oldMasks, ms],
    ])
      for (let m of src) {
        let a = Math.max(m.start, r.start),
          b = Math.min(m.end, r.start + r.text.length);
        if (b > a) dst.push({ ...m, start: at + a - r.start, end: at + b - r.start });
      }
    oldMatches.forEach((m, j) => {
      if (m.index >= r.start && m.index < r.start + r.text.length) {
        if (oldAssign[j]) qa[q] = oldAssign[j];
        q++;
      }
    });
  });
  state.text = next;
  state.paraAssign = pa;
  state.assign = qa;
  state.marks = ma;
  state.masks = ms;
  state.pageBreaks = br;
  $("text").value = next;
  selection = null;
  // 옮긴 문단은 계속 선택된 채로 (모바일에서 여러 번 이어서 옮길 수 있게), 삭제면 선택 해제
  activePara = to >= 0 ? to : -1;
  render();
  panel();
  commit();
}
$("prevPage").onclick = () => {
  currentPage--;
  render();
};
$("nextPage").onclick = () => {
  currentPage++;
  render();
};
$("autoPages").onclick = () => {
  if (pageHeight()) return runAutoSplit();
  choose("layout");
  setTimeout(() => $("splitGroup")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
  notice(T("나누는 기준을 고른 뒤 '자동으로 나누기'를 눌러 주세요."));
};
$("undoBreak").onclick = () => {
  let ranges = pageRanges();
  if (ranges.length < 2) return;
  let i = currentPage > 0 ? currentPage : 1;
  let boundary = ranges[i][0];
  state.pageBreaks = (state.pageBreaks || []).filter((x) => x !== boundary);
  currentPage = Math.max(0, i - 1);
  render();
  commit();
  notice(T("페이지 구분을 취소했어요."));
};
$("clearPages").onclick = () => {
  state.pageBreaks = [];
  currentPage = 0;
  render();
  commit();
  notice(T("모든 페이지를 합쳤어요."));
};
let designTab = "layout";
let fontTab = "ko",
  advancedOpen = (() => {
    try {
      return localStorage.getItem("excerpt-more-open") === "1";
    } catch (e) {
      return false;
    }
  })();
// 영어·일본어 글꼴: 책 발췌에 어울리는 것 위주로, 쓰임새별로 묶어 보여준다
const FOREIGN_GROUPS = {
  en: [
    [T("세리프 · 책 본문"), ["EB Garamond", "Cormorant Garamond", "Libre Baskerville", "Lora", "Crimson Pro", "Source Serif 4", "Spectral"]],
    [T("세리프 · 제목용"), ["Playfair Display"]],
    [T("산세리프"), ["Inter", "DM Sans", "IBM Plex Sans", "Work Sans"]],
    [T("고정폭 · 손글씨"), ["IBM Plex Mono", "Space Mono", "Caveat"]],
  ],
  jp: [
    [T("명조"), ["Noto Serif JP", "Shippori Mincho", "Zen Old Mincho", "BIZ UDPMincho"]],
    [T("고딕"), ["Noto Sans JP", "Zen Kaku Gothic New", "BIZ UDPGothic", "M PLUS 1p"]],
    [T("둥근 · 손글씨"), ["Zen Maru Gothic", "M PLUS Rounded 1c", "Klee One", "Yomogi"]],
  ],
};
// 목록에서 뺀 글꼴(Cinzel)도 예전에 고른 작업에서는 계속 보이게 허용 목록에는 남긴다
const foreignFonts = {
  en: [...FOREIGN_GROUPS.en.flatMap(([, l]) => l), "Cinzel"],
  jp: FOREIGN_GROUPS.jp.flatMap(([, l]) => l),
};
document.addEventListener("click", (e) => {
  if (activePara !== -1 && !e.target.closest("#paper p") && !e.target.closest("#selectionPopup,#mobileParaBar")) {
    activePara = -1;
    document.querySelectorAll("#paper .selected-para").forEach((p) => p.classList.remove("selected-para"));
    syncMobilePara();
  }
});
// 방금 칠했거나 미리보기에서 누른 형광펜: 선택이 없어도 모양·색·투명도를 바꾸면 이 형광펜에 바로 반영
let activeHighlight = null;
function highlightsIn(r) {
  return (state.marks || []).filter((m) => m.kind === "highlight" && m.start < r.end && m.end > r.start);
}
let textMarkColor = "#b4442f",
  markColor = "#f2d76b",
  markOpacity = 0.65,
  markMode = "full";
function syncPens() {
  let s = state.style;
  markColor = s.penColor || defaults.penColor;
  markOpacity = +s.penOpacity || defaults.penOpacity;
  markMode = s.penMode || defaults.penMode;
  textMarkColor = s.penText || defaults.penText;
}
function savePens() {
  Object.assign(state.style, { penColor: markColor, penOpacity: markOpacity, penMode: markMode, penText: textMarkColor });
}
let customFonts = [],
  selection = null,
  activePara = -1;
const fontDB = new Promise((resolve) => {
  try {
    let r = indexedDB.open("excerpt-fonts", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fonts", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(null);
  } catch (e) {
    resolve(null);
  }
});
const customFontData = new Map();
async function loadCustom(f) {
  let face = new FontFace(f.id, f.data);
  await face.load();
  document.fonts.add(face);
  customFonts.push([f.id, f.name]);
  customFontData.set(f.id, { data: f.data });
}

/* ───────── 사진 저장소 (IndexedDB) ─────────
   사진·인물 아이콘은 용량이 커서 localStorage 대신 IndexedDB에 보관하고,
   작업 상태에는 'idb:아이디' 형태의 참조만 남긴다. IndexedDB를 쓸 수 없는 환경에서는 예전처럼 data URL로 보관. */
const mediaURLs = new Map(),
  mediaBlobs = new Map();
const mediaDB = new Promise((resolve) => {
  try {
    let r = indexedDB.open("excerpt-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("media", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(null);
  } catch (e) {
    resolve(null);
  }
});
function idbReq(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function mediaSrc(ref) {
  if (!ref) return "";
  ref = String(ref);
  return ref.startsWith("idb:") ? mediaURLs.get(ref.slice(4)) || "" : ref;
}
async function storeMedia(blob) {
  let db = await mediaDB;
  if (db) {
    let id = "m" + newId();
    try {
      await idbReq(db.transaction("media", "readwrite").objectStore("media").put({ id, blob }));
      mediaBlobs.set(id, blob);
      mediaURLs.set(id, URL.createObjectURL(blob));
      return "idb:" + id;
    } catch (e) {}
  }
  return blobToDataURL(blob);
}
/* 발췌 보관함 (IndexedDB): 작업 하나하나를 문서로 보관. 사진 정리할 때 보관함 문서가 쓰는 사진도 지키려고 여기서 연다 */
const archiveDB = new Promise((resolve) => {
  try {
    let r = indexedDB.open("excerpt-archive", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("docs", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => resolve(null);
  } catch (e) {
    resolve(null);
  }
});
async function archiveAll() {
  let db = await archiveDB;
  if (!db) return null;
  return idbReq(db.transaction("docs").objectStore("docs").getAll());
}
function mediaRefs(docs = []) {
  let refs = new Set(),
    addStyle = (st) => {
      (st?.characters || []).forEach((c) => c.avatar && refs.add(c.avatar));
      if (st?.bgImage) refs.add(st.bgImage);
    },
    addState = (st) => {
      (st?.photos || []).forEach((x) => x?.src && refs.add(x.src));
      addStyle(st?.style);
    };
  addState(state);
  presets.forEach((p) => addStyle(p.style));
  docs.forEach((d) => addState(d.state));
  return refs;
}
async function initMedia() {
  let db = await mediaDB;
  if (!db) return;
  try {
    for (let m of await idbReq(db.transaction("media").objectStore("media").getAll())) {
      mediaBlobs.set(m.id, m.blob);
      mediaURLs.set(m.id, URL.createObjectURL(m.blob));
    }
    // 예전 버전에서 localStorage에 넣어 둔 사진(data URL)을 IndexedDB로 옮긴다
    let moved = new Map(),
      changed = false;
    async function migrate(obj, key) {
      let v = obj?.[key];
      if (typeof v !== "string" || !v.startsWith("data:")) return;
      if (!moved.has(v)) moved.set(v, await storeMedia(await (await fetch(v)).blob()));
      obj[key] = moved.get(v);
      changed = true;
    }
    for (let x of photoList()) await migrate(x, "src");
    for (let c of state.style.characters) await migrate(c, "avatar");
    await migrate(state.style, "bgImage");
    for (let p of presets) for (let c of p.style?.characters || []) await migrate(c, "avatar");
    // 어디에서도(지금 작업·프리셋·보관함) 쓰지 않는 사진은 정리. 보관함을 못 읽으면 지우지 않는다
    let docs = await archiveAll().catch(() => null),
      refs = docs ? mediaRefs(docs) : null;
    if (refs) for (let id of [...mediaBlobs.keys()])
      if (!refs.has("idb:" + id)) {
        db.transaction("media", "readwrite").objectStore("media").delete(id);
        URL.revokeObjectURL(mediaURLs.get(id));
        mediaURLs.delete(id);
        mediaBlobs.delete(id);
      }
    if (changed) {
      history = [];
      lastSnapshot = snapshot();
      persist();
    }
  } catch (e) {}
  render();
  panel();
}
async function initFonts() {
  let db = await fontDB;
  if (!db) return;
  let r = db.transaction("fonts").objectStore("fonts").getAll();
  r.onsuccess = async () => {
    for (let f of r.result) {
      try {
        await loadCustom(f);
      } catch (e) {}
    }
    panel();
    render();
  };
}
function textPx(k) {
  let s = state.style;
  if (s[k] != null && s[k] !== "") return +s[k];
  return (s.size * (k === "dialoguePx" ? (s.dialogueSize ?? 100) : (s.speakerSize ?? 100))) / 100;
}
// 예전엔 대사·이름 크기를 pt로 저장했다 → 보이는 크기 그대로 px로 바꾼다 (1pt = 4/3px)
function normalizeSizes(st) {
  for (let [pt, px] of [
    ["dialoguePt", "dialoguePx"],
    ["speakerPt", "speakerPx"],
  ]) {
    if (st[pt] != null && st[pt] !== "" && (st[px] == null || st[px] === "")) st[px] = Math.round(((+st[pt] * 4) / 3) * 100) / 100;
    delete st[pt];
  }
  return st;
}
function avatarRadius(c) {
  return c.avatarShape === "square" ? "0" : c.avatarShape === "rounded" ? "22%" : "50%";
}
function namedDialogue(p) {
  let m = p.match(
    /^\s*(?:\*\*)?(?:([^|\n]{1,50}?)\s*\|\s*)?(?:"([^"\n]*)"|“([^”\n]*)”|「([^」\n]*)」|『([^』\n]*)』)(?:\*\*)?(?:[ \t]*\n?[ \t]*(?:\*\*)?\(([\s\S]*?)\)(?:\*\*)?)?\s*$/,
  );
  if (!m) return null;
  return { name: m[1]?.trim() || "", original: m[2] ?? m[3] ?? m[4] ?? m[5], translation: m[6] };
}
function autoSpeaker(i) {
  let p = state.text.split(/\n\n+/)[i] || "",
    d = namedDialogue(p);
  return d?.name ? state.style.characters.find((c) => c.name === d.name) : null;
}
function detectSpeakers() {
  for (let p of state.text.split(/\n\n+/)) {
    let d = namedDialogue(p);
    if (d?.name && !state.style.characters.some((c) => c.name === d.name)) {
      state.style.characters.push({ id: "auto-" + encodeURIComponent(d.name), name: d.name, color: state.style.color });
    }
  }
}
function speakerAt(i) {
  let id = (state.paraAssign || {})[i];
  return id ? state.style.characters.find((c) => c.id === id) : autoSpeaker(i);
}
function segments(interactive = true) {
  detectSpeakers();
  let out = [],
    offset = 0,
    pi = 0;
  let paras = state.text.split(/(\n\n+)/);
  let old = oldSegments(),
    colors = [],
    quoteRanges = matches().map((m) => [m.index, m.index + m[0].length]),
    parenRanges = [...state.text.matchAll(/\([^()\n]*\)|（[^（）\n]*）/g)].map((m) => [m.index, m.index + m[0].length]);
  for (let seg of old) for (let i = 0; i < seg.text.length; i++) colors.push(seg.color);
  // 글자마다 범위를 다시 찾지 않도록 위치별 표를 한 번 만든다 (긴 글에서 입력이 느려지지 않게)
  let N = state.text.length,
    maskAt = new Array(N).fill(""),
    parenAt = new Uint8Array(N),
    quoteAt = new Uint8Array(N),
    marksAt = new Array(N),
    marksList = state.masks || [];
  for (let k = marksList.length - 1; k >= 0; k--) {
    let m = marksList[k];
    for (let j = Math.max(0, m.start); j < Math.min(N, m.end); j++) maskAt[j] = m.kind;
  }
  for (let [a, b] of parenRanges) parenAt.fill(1, a, b);
  for (let [a, b] of quoteRanges) quoteAt.fill(1, a, b);
  (state.marks || []).forEach((m, k) => {
    for (let j = Math.max(0, m.start); j < Math.min(N, m.end); j++) (marksAt[j] ||= []).push(k);
  });
  let noMarks = [],
    markCache = new Map();
  let marksFor = (at) => {
    let idx = marksAt[at];
    if (!idx) return [noMarks, "[]"];
    let sig = idx.join(",");
    if (!markCache.has(sig)) {
      let list = idx.map((k) => state.marks[k]);
      markCache.set(sig, [list, JSON.stringify(list)]);
    }
    return markCache.get(sig);
  };
  for (let part of paras) {
    if (/^\n\n+$/.test(part)) {
      out.push({ text: part, color: state.style.color, start: offset });
      offset += part.length;
      pi++;
      continue;
    }
    let id = (state.paraAssign || {})[pi],
      c = speakerAt(pi),
      d = namedDialogue(part);
    let visible = null,
      swap = null, // 한국어만: 번역을 감싼 괄호 자리에 따옴표를 대신 보여 준다 (글자 수가 같아 위치 계산은 그대로)
      koFrom = -1,
      koTo = -1,
      koColor = null;
    if (d) {
      let mode = d.translation === undefined ? "both" : state.style.bilingualMode || "both",
        a = part.indexOf(d.original, part.indexOf("|") + 1),
        b = d.translation === undefined ? -1 : part.lastIndexOf(d.translation),
        quotes = !state.style.hideQuotes;
      visible = new Set();
      let add = (start, end) => {
        for (let j = start; j < end; j++) visible.add(j);
      };
      // 원문 대사는 '병기'든 '원문만'이든 따옴표를 그대로 (따옴표 숨기기면 숨김)
      if (mode !== "ko" || b < 0) add(a - (quotes ? 1 : 0), a + d.original.length + (quotes ? 1 : 0));
      if (b >= 0 && mode === "ko") {
        // 한국어만: 번역을 대사로 — 인물(또는 대사 기본) 색, 괄호 대신 따옴표
        koFrom = b - 1;
        koTo = b + d.translation.length + 1;
        koColor = colors[offset + a];
        add(b, b + d.translation.length);
        if (quotes && part[b - 1] === "(" && part[b + d.translation.length] === ")") {
          let open = part[a - 1],
            pair = open === '"' ? ['"', '"'] : ["“", "”"];
          swap = { [b - 1]: pair[0], [b + d.translation.length]: pair[1] };
          visible.add(b - 1);
          visible.add(b + d.translation.length);
        }
      } else if (b >= 0 && mode !== "original") {
        if (mode === "both") {
          let n = part.lastIndexOf("\n", b);
          if (n >= 0) visible.add(n);
        }
        add(
          b - (mode === "both" && !state.style.hideParens ? 1 : 0),
          b + d.translation.length + (mode === "both" && !state.style.hideParens ? 1 : 0),
        );
      }
    }
    for (let i = 0; i < part.length;) {
      let t = String.fromCodePoint(part.codePointAt(i)),
        at = offset + i,
        mask = maskAt[at] || "",
        ko = i >= koFrom && i < koTo,
        color = id === "narration" ? state.style.color : c?.color || (ko ? koColor : colors[at]) || state.style.color,
        paren = !ko && !!parenAt[at];
      if (paren && state.style.parenColor) color = state.style.parenColor;
      if (visible && !visible.has(i)) {
        i += t.length;
        continue;
      }
      let shown = swap?.[i];
      if (!visible && state.style.hideQuotes && /["“”「」『』]/.test(t)) {
        i += t.length;
        continue;
      }
      if (!visible && state.style.hideParens && /[()]/.test(t)) {
        i += t.length;
        continue;
      }
      let [marks, marksJSON] = marksFor(at),
        picked = interactive && !!selection && at >= selection.start && at < selection.end,
        dialogue = id !== "narration" && (!!c || !!d || !!quoteAt[at]),
        markKey = marksJSON + picked + dialogue + paren;
      let prev = out[out.length - 1];
      if (
        prev &&
        prev.markKey === markKey &&
        prev.color === color &&
        prev.mask === mask &&
        prev.start + prev.text.length === at &&
        !/\n\n/.test(prev.text)
      )
        prev.text += shown ?? t;
      else out.push({ text: shown ?? t, color, mask, start: at, marks, markKey, picked, dialogue, paren });
      i += t.length;
    }
    offset += part.length;
  }
  return out;
}
function applyPartialFont(v) {
  if (!selection) return;
  let { start, end } = selection;
  state.marks = (state.marks || []).flatMap((m) =>
    m.kind !== "font" || m.end <= start || m.start >= end
      ? [m]
      : [...(m.start < start ? [{ ...m, end: start }] : []), ...(m.end > end ? [{ ...m, start: end }] : [])],
  );
  if (v) {
    state.marks.push({ start, end, kind: "font", font: v });
    ensureFontLink(v);
  }
  window.getSelection()?.removeAllRanges();
  render();
  panel();
  commit();
}
function markSelection(kind, keep = false) {
  captureSelection();
  if (!selection) {
    notice(T("미리보기에서 글자를 먼저 선택하세요"));
    return;
  }
  let { start, end } = selection;
  let marks = state.marks || [];
  let key = kind === "clear" ? null : kind;
  // 보조색: 고른 곳이 이미 전부 보조색이면 다시 누를 때 지운다
  let undoAccent =
    key === "accent" &&
    (() => {
      for (let i = start; i < end; i++) if (!marks.some((m) => m.kind === "accent" && m.start <= i && m.end > i)) return false;
      return true;
    })();
  // 보조색과 직접 고른 글자색은 서로 바꿔 칠한다
  let same = (m) => m.kind === key || (["accent", "color"].includes(key) && ["accent", "color"].includes(m.kind));
  state.marks = marks.flatMap((m) =>
    (key && !same(m)) || m.end <= start || m.start >= end
      ? [m]
      : [...(m.start < start ? [{ ...m, end: start }] : []), ...(m.end > end ? [{ ...m, start: end }] : [])],
  );
  // 서식 해제는 블러·가림까지 모두 지운다 (겹쳐 칠한 것도 고른 범위 안은 전부)
  if (!key)
    state.masks = (state.masks || []).flatMap((m) =>
      m.end <= start || m.start >= end
        ? [m]
        : [...(m.start < start ? [{ ...m, end: start }] : []), ...(m.end > end ? [{ ...m, start: end }] : [])],
    );
  if (key === "accent") {
    if (!undoAccent) state.marks.push({ start, end, kind: "accent" });
  } else if (key) state.marks.push({ start, end, kind: key, color: key === "color" ? textMarkColor : markColor, opacity: markOpacity, mode: markMode });
  if (key === "highlight") activeHighlight = { start, end };
  // keep: 색·모양을 계속 바꿔 보는 중이면 선택을 유지해 바로바로 다시 적용되게 한다
  if (!keep) selection = null;
  window.getSelection()?.removeAllRanges();
  render();
  if (!keep) commit();
}
function captureSelection() {
  let sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return;
  let r = sel.getRangeAt(0);
  function point(n, o) {
    let el = n.nodeType === 3 ? n.parentElement : n;
    if (!el?.matches("[data-offset]")) return null;
    return Number(el.dataset.offset) + o;
  }
  let a = point(r.startContainer, r.startOffset),
    b = point(r.endContainer, r.endOffset);
  if (a !== null && b !== null && b > a && $("paper").contains(r.startContainer) && $("paper").contains(r.endContainer))
    selection = { start: a, end: b };
}
document.addEventListener("selectionchange", () => {
  captureSelection();
  let hint = document.getElementById("fontScope"),
    reset = document.getElementById("resetPartialFont");
  if (hint) hint.textContent = selection ? T("선택한 글자만 변경") : T("본문 전체 글꼴");
  if (reset) reset.hidden = !selection;
  let pop = $("selectionPopup"),
    sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount || !$("paper").contains(sel.anchorNode) || !$("paper").contains(sel.focusNode)) {
    pop.classList.add("hidden");
    return;
  }
  let rect = sel.getRangeAt(0).getBoundingClientRect();
  if (!rect.width) return;
  pop.classList.remove("hidden");
  pop.style.setProperty("--accent-c", state.style.accentColor || defaults.accentColor);
  pop.style.left = Math.max(4, Math.min(rect.left, innerWidth - pop.offsetWidth - 4)) + "px";
  pop.style.top = Math.max(4, rect.top - pop.offsetHeight - 8) + "px";
});
$("selectionPopup").addEventListener("mousedown", (e) => e.preventDefault());
$("selectionPopup").onclick = (e) => {
  let k = e.target.closest("button")?.dataset.quick;
  if (!k) return;
  if (k === "more") {
    choose("marks");
    $("selectionPopup").classList.add("hidden");
    return;
  }
  if (k === "blur") maskSelection(k);
  else markSelection(k);
  if (k === "dot") notice(T("방점은 다시 선택해 '서식 해제'로 지울 수 있어요."));
  $("selectionPopup").classList.add("hidden");
};
function maskSelection(kind) {
  captureSelection();
  if (!selection) {
    notice(T("미리보기에서 가릴 글자를 먼저 선택하세요"));
    return;
  }
  let { start, end } = selection;
  state.masks = (state.masks || []).flatMap((m) =>
    m.end <= start || m.start >= end
      ? [m]
      : [...(m.start < start ? [{ ...m, end: start }] : []), ...(m.end > end ? [{ ...m, start: end }] : [])],
  );
  if (kind) state.masks.push({ start, end, kind });
  selection = null;
  window.getSelection()?.removeAllRanges();
  render();
  commit();
}

const GUIDE_CLASSES = ["drop-before", "drop-after", "guide-left", "guide-center", "guide-right", "drop-wrap-left", "drop-wrap-right", "drop-obj-before", "drop-obj-after"];
function clearOrnamentGuide() {
  document.querySelectorAll("." + GUIDE_CLASSES.join(",.")).forEach((x) => x.classList.remove(...GUIDE_CLASSES));
}
/* 사진을 끌 때: 문단 사이에 놓으면 일반 배치(가로 위치로 왼쪽·가운데·오른쪽),
   문단 한가운데에 놓으면 글 감싸기(그 문단의 왼쪽/오른쪽에 굵은 세로 막대로 표시) */
function photoDropTarget(x, y) {
  let t = dropTarget(x, y);
  if (!t) return null;
  if (state.style.writing === "vertical") return { ...t, side: "center", key: "b" + t.index };
  let body = $("paper").querySelector(".typeset-body").getBoundingClientRect(),
    f = (x - body.left) / body.width;
  for (let row of $("paper").querySelectorAll("p[data-para-index]")) {
    let r = row.getBoundingClientRect(),
      inner = Math.min(r.height * 0.3, 18);
    if (y > r.top + inner && y < r.bottom - inner && x >= r.left - 20 && x <= r.right + 20)
      return { row, index: +row.dataset.paraIndex, wrap: f < 0.5 ? "left" : "right", key: "w" + row.dataset.paraIndex + (f < 0.5 ? "l" : "r") };
  }
  let side = f < 0.34 ? "left" : f > 0.66 ? "right" : "center";
  return { ...t, side, key: "b" + t.index + side };
}
