/* ───────── 화면 언어 (한국어 · English · 日本語) ─────────
   화면 글자만 바꾼다. 원문·제목·출처처럼 종이(저장 이미지)에 들어가는 글은 언어와 상관없이 그대로.
   처음엔 브라우저 언어를 따르고, 상단에서 고르면 그 선택을 기억한다. */
const UI_LANGS = ["ko", "en", "ja"];
const uiLang = (() => {
  try {
    let saved = localStorage.getItem("excerpt-ui-lang");
    if (UI_LANGS.includes(saved)) return saved;
  } catch (e) {}
  let first = String((navigator.languages && navigator.languages[0]) || navigator.language || "").toLowerCase();
  if (first.startsWith("ja")) return "ja";
  if (first.startsWith("en")) return "en";
  return "ko";
})();
const uiLocale = { ko: "ko-KR", en: "en-US", ja: "ja-JP" }[uiLang];
document.documentElement.lang = uiLang;
if (uiLang !== "ko") document.documentElement.classList.add("ui-" + uiLang);
// 번역 사전: { "한국어": ["English", "日本語"] } — js/00-i18n-dict.js 에서 채운다
const I18N = (window.I18N_DICT ||= {});
function trLookup(ko) {
  if (uiLang === "ko") return null;
  let hit = I18N[ko];
  return hit ? hit[uiLang === "en" ? 0 : 1] ?? null : null;
}
// T("문장") 또는 T`문장 ${값}` — 템플릿은 ${...} 자리를 {0},{1}…로 바꿔 사전에서 찾는다
function T(s, ...vals) {
  if (Array.isArray(s) && s.raw) {
    let key = s[0];
    for (let i = 1; i < s.length; i++) key += "{" + (i - 1) + "}" + s[i];
    let hit = trLookup(key);
    if (hit != null) return hit.replace(/\{(\d+)\}/g, (_, n) => String(vals[+n] ?? ""));
    let out = s[0];
    for (let i = 1; i < s.length; i++) out += String(vals[i - 1]) + s[i];
    return out;
  }
  let hit = trLookup(s);
  return hit ?? s;
}
// index.html에 박혀 있는 글자(버튼·제목·안내)를 번역 — 종이와 입력란은 건드리지 않는다
function translateStatic(root = document.body) {
  if (uiLang === "ko") return;
  let skip = (el) => el.closest("#paper, #text, #paperFrame, script, style, svg");
  let walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (let n of nodes) {
    if (!/[가-힣]/.test(n.nodeValue) || skip(n.parentElement)) continue;
    let raw = n.nodeValue,
      lead = raw.match(/^\s*/)[0],
      trail = raw.match(/\s*$/)[0],
      core = raw.trim(),
      hit = trLookup(raw) ?? trLookup(core);
    if (hit != null) n.nodeValue = trLookup(raw) != null ? hit : lead + hit + trail;
  }
  for (let el of root.querySelectorAll("[title], [aria-label], [placeholder], [alt]")) {
    if (skip(el)) continue;
    for (let a of ["title", "aria-label", "placeholder", "alt"]) {
      let v = el.getAttribute(a);
      if (v && /[가-힣]/.test(v)) {
        let hit = trLookup(v);
        if (hit != null) el.setAttribute(a, hit);
      }
    }
  }
  let t = trLookup(document.title);
  if (t) document.title = t;
}
function setUiLang(lang) {
  if (!UI_LANGS.includes(lang) || lang === uiLang) return;
  try {
    localStorage.setItem("excerpt-ui-lang", lang);
  } catch (e) {}
  // 화면 글자는 곳곳에서 만들어지니, 저장을 마친 뒤 새로 불러와 한 번에 바꾼다
  try {
    if (typeof persist === "function") persist();
  } catch (e) {}
  Promise.resolve(typeof flushArchive === "function" ? flushArchive() : null)
    .catch(() => {})
    .then(() => location.reload());
}
if (uiLang === "ja") {
  let l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;500;600;700&display=swap";
  l.setAttribute("data-ui-font", "");
  document.head.append(l);
}
// 앱이 글자를 만들기 전에, index.html에 쓰인 글자부터 바꿔 둔다
translateStatic();
{
  let sel = document.getElementById("uiLang");
  if (sel) {
    sel.value = uiLang;
    sel.onchange = () => setUiLang(sel.value);
  }
}
