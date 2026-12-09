/* ───────── 설정 칸 정돈: 묶음 머리·접기·값 요약, 바뀐 설정 표시, 미리보기에서 바로 열기, ⌘K ─────────
   (설정 칸 HTML은 그대로 만들고, 그린 뒤에 여기서 묶음을 정리하고 표시만 더한다) */

const COLLAPSE_KEY = "excerpt-collapsed-groups";
let collapsedGroups = new Set(
  (() => {
    try {
      let v = JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) {
      return [];
    }
  })(),
);
function saveCollapsed() {
  try {
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...collapsedGroups].slice(-200)));
  } catch (e) {}
}
// 글자만 (도움말 !·예전 이름·값 요약은 빼고)
function cleanText(el) {
  let c = el.cloneNode(true);
  c.querySelectorAll(".help,.old-name,.group-sum,.group-caret,.row-reset,input,select,textarea,.sm-demo").forEach((x) => x.remove());
  return c.textContent.replace(/\s+/g, " ").trim();
}
function placeLabel() {
  let w = currentWhere();
  if (tab === "design") return DESIGN_SUBS[designTab] || "";
  if (subTabs[tab]) return (subTabs[tab].find((x) => x[0] === subTab[tab]) || [])[1] || "";
  return (tabs.find((x) => x[0] === tab) || [])[1] || w;
}
// 바뀐 값을 알아볼 수 있는 설정 칸들 (글을 쓰는 칸은 내용이라 빼고)
function keyedInputs(root) {
  return [...root.querySelectorAll("[data-key]")].filter((el) => !(el.tagName === "INPUT" && el.type === "text") && el.tagName !== "TEXTAREA");
}
function fieldKeys(el) {
  return [...new Set(keyedInputs(el).map((x) => x.dataset.key))];
}

/* 1. 묶음 정리: 묶음 밖에 흩어진 칸들을 그 자리 이름의 묶음으로 감싼다 → 모든 묶음에 머리줄·번호 */
function wrapLooseRuns(box) {
  let kids = [...box.children],
    run = [],
    flush = () => {
      if (!run.length) return;
      if (run.every((x) => x.matches("p.hint, .hint") || !x.textContent.trim())) {
        run = [];
        return;
      }
      let g = document.createElement("div");
      g.className = "group auto-group";
      let h = document.createElement("h3");
      h.textContent = placeLabel();
      run[0].before(g);
      g.append(h, ...run);
      run = [];
    };
  for (let el of kids) {
    if (el.matches(".sub-tabs, .design-tabs, .picked-bar")) {
      flush();
      continue;
    }
    if (el.matches("details.more-group")) {
      // '더 보기'는 바로 앞 묶음에 넣는다
      flush();
      let prev = el.previousElementSibling;
      if (prev && prev.matches(".group:not(details)")) prev.append(el);
      continue;
    }
    if (el.matches(".group")) {
      flush();
      continue;
    }
    run.push(el);
  }
  flush();
}

/* 2. 접기: 머리줄을 누르면 접히고, 접히면 지금 값을 요약해 보여준다 */
function groupSummary(g) {
  let parts = [];
  for (let f of g.querySelectorAll(".field, .toggle-chip")) {
    if (f.closest("details:not([open])") && f.closest("details") !== g) continue;
    let label = f.matches(".toggle-chip") ? cleanText(f) : cleanText(f.querySelector(":scope > label") || f);
    let v = "";
    if (f.matches(".toggle-chip")) {
      if (!f.querySelector("input")?.checked) continue;
    } else {
      let num = f.querySelector('input[type="number"]'),
        sel = f.querySelector("select"),
        col = f.querySelector('input[type="color"]'),
        txt = f.querySelector('input[type="text"]');
      if (num) v = num.value;
      else if (sel) v = sel.selectedOptions[0]?.textContent || "";
      else if (col) v = f.querySelector("[data-color-label]")?.textContent || col.value;
      else if (txt) v = txt.value ? "“" + txt.value.slice(0, 14) + (txt.value.length > 14 ? "…" : "") + "”" : "";
      if (!v) continue;
    }
    parts.push(label && v ? label + " " + v.trim() : label);
    if (parts.length >= 3) break;
  }
  return parts.join(" · ");
}
function setupGroups(box) {
  let where = currentWhere();
  box.querySelectorAll(":scope > .group:not(details) > h3, :scope > .group > h3").forEach((h) => {
    let g = h.parentElement,
      id = where + "|" + cleanText(h);
    if (h.querySelector(".group-caret")) return;
    h.classList.add("group-head");
    h.tabIndex = 0;
    h.setAttribute("role", "button");
    let sum = document.createElement("span");
    sum.className = "group-sum";
    let mark = document.createElement("span");
    mark.className = "group-dot";
    mark.setAttribute("aria-hidden", "true");
    let caret = document.createElement("span");
    caret.className = "group-caret";
    caret.setAttribute("aria-hidden", "true");
    h.append(sum, mark, caret);
    let apply = () => {
      let closed = collapsedGroups.has(id);
      g.classList.toggle("collapsed", closed);
      h.setAttribute("aria-expanded", String(!closed));
      sum.textContent = closed ? groupSummary(g) : "";
    };
    let flip = (e) => {
      if (e.target.closest(".help,button,input,select,a")) return;
      if (collapsedGroups.has(id)) collapsedGroups.delete(id);
      else collapsedGroups.add(id);
      saveCollapsed();
      apply();
    };
    h.addEventListener("click", flip);
    h.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target === h) {
        e.preventDefault();
        flip(e);
      }
    });
    g._applyCollapse = apply;
    apply();
  });
}
// 숨은 칸으로 가야 할 때(설정 찾기, 미리보기에서 열기) 접힌 묶음·더 보기를 연다
function revealSetting(el) {
  let g = el.closest(".group.collapsed");
  if (g) {
    let h = g.querySelector(":scope > h3");
    collapsedGroups.delete(currentWhere() + "|" + cleanText(h));
    saveCollapsed();
    g._applyCollapse?.();
  }
  let det = el.closest("details");
  if (det && !det.open) det.open = true;
}
function flashSetting(target) {
  if (!target) return;
  revealSetting(target);
  target.scrollIntoView({ block: "center", behavior: "smooth" });
  target.classList.remove("found-flash");
  void target.offsetWidth;
  target.classList.add("found-flash");
  setTimeout(() => target.classList.remove("found-flash"), 1800);
}

/* 3. 바뀐 설정: 줄·하위 탭·타일에 점, 머리줄에 개수, 줄마다 ↺(그 값만 기본으로) */
let placeKeys = null;
function buildPlaceKeys() {
  let keep = { tab, subTab: { ...subTab }, designTab },
    map = {};
  for (let [t, k] of SEARCH_PLACES) {
    try {
      if (k && t === "design") designTab = k;
      else if (k) subTab[t] = k;
      tab = t;
      let doc = new DOMParser().parseFromString("<div>" + panelHTML(t) + "</div>", "text/html");
      map[t + (k ? ":" + k : "")] = new Set(fieldKeys(doc.body));
    } catch (e) {}
  }
  tab = keep.tab;
  Object.assign(subTab, keep.subTab);
  designTab = keep.designTab;
  return map;
}
function placeChanged(p) {
  let keys = placeKeys?.[p];
  return !!keys && [...keys].some((k) => k in defaults && settingChanged(k));
}
function refreshChanged() {
  let box = $("controls");
  if (!box) return;
  if (!placeKeys) placeKeys = buildPlaceKeys();
  let where = currentWhere(),
    seenHere = (placeKeys[where] ||= new Set()),
    changed = new Set();
  for (let f of box.querySelectorAll(".field, .toggle-chip")) {
    let keys = fieldKeys(f).filter((k) => k in defaults);
    keys.forEach((k) => seenHere.add(k));
    let on = keys.length > 0 && keys.some(settingChanged);
    f.classList.toggle("is-changed", on);
    if (on) keys.filter(settingChanged).forEach((k) => changed.add(k));
    if (f.matches(".field") && keys.length && !f.querySelector(".row-reset")) {
      let lab = f.querySelector(":scope > label");
      if (lab) {
        let b = document.createElement("button");
        b.type = "button";
        b.className = "row-reset";
        b.textContent = "↺";
        b.title = T("이 값만 기본으로");
        b.setAttribute("aria-label", plain(cleanText(lab)) + " — " + T("이 값만 기본으로"));
        b.dataset.resetKeys = keys.join(",");
        lab.append(b);
      }
    }
  }
  // 묶음 머리: 안에 바뀐 칸이 있으면 점
  box.querySelectorAll(".group").forEach((g) => g.classList.toggle("has-changes", !!g.querySelector(".is-changed")));
  let n = changed.size,
    badge = $("changedCount");
  if (!badge && $("reset")) {
    badge = document.createElement("span");
    badge.id = "changedCount";
    $("reset").before(badge);
  }
  if (badge) {
    badge.hidden = !n;
    badge.textContent = T`바뀐 설정 ${n}`;
  }
  // 타일·하위 탭
  for (let [t] of tabs) {
    let places = Object.keys(placeKeys).filter((p) => p === t || p.startsWith(t + ":"));
    let on = places.some(placeChanged);
    document.querySelectorAll(`[data-tab="${t}"]`).forEach((b) => b.classList.toggle("has-changes", on));
  }
  box.querySelectorAll("[data-sub-tab]").forEach((b) => b.classList.toggle("has-changes", placeChanged(b.dataset.subTab)));
  box.querySelectorAll("[data-design-tab]").forEach((b) => b.classList.toggle("has-changes", placeChanged("design:" + b.dataset.designTab)));
  box.querySelectorAll(".group.collapsed").forEach((g) => g._applyCollapse?.());
}
document.addEventListener("click", (e) => {
  let b = e.target.closest?.(".row-reset");
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  for (let k of b.dataset.resetKeys.split(",")) resetSetting(k);
  render();
  commit();
  panel();
  notice(T("이 값을 기본으로 되돌렸어요. 실행 취소(↶)로 다시 살릴 수 있어요."));
});

/* 4. 미리보기에서 고른 것: 설정 칸 맨 위에 '미리보기에서 고름 › …' 줄 */
let pickedLabel = "";
function pickedBar(box) {
  box.querySelector(".picked-bar")?.remove();
  if (!pickedLabel) return;
  let bar = document.createElement("div");
  bar.className = "picked-bar";
  bar.innerHTML = `<span class="mono">${T("미리보기에서 고름")}</span><span aria-hidden="true">›</span><b>${esc(pickedLabel)}</b><button type="button" data-unpick>${T("선택 풀기 ×")}</button>`;
  box.prepend(bar);
}
document.addEventListener("click", (e) => {
  if (e.target.closest?.("[data-unpick]")) {
    pickedLabel = "";
    $("controls").querySelector(".picked-bar")?.remove();
  }
});
// 탭 타일을 직접 누르면 '미리보기에서 고름'은 끝
for (let id of ["nav", "mobiletabs"])
  $(id)?.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("[data-tab]")) pickedLabel = "";
    },
    true,
  );
function findHead(text) {
  return [...$("controls").querySelectorAll(".group > h3, details > summary")].find((h) => cleanText(h).startsWith(text));
}
function openFromPreview(label, place, head) {
  pickedLabel = label;
  choose(place);
  if (head) flashSetting(findHead(head));
}
$("paper").addEventListener("click", (e) => {
  let el = e.target.closest("[data-pick]");
  if (!el || drag) return;
  let kind = el.dataset.pick;
  if (kind === "title" || kind === "credit") {
    designTab = "text";
    openFromPreview(kind === "title" ? T("제목") : T("출처"), "design", kind === "title" ? T("제목") : T("출처"));
  } else if (kind === "page") {
    designTab = "decor";
    openFromPreview(T("페이지 번호"), "design", T("페이지 번호"));
  } else if (kind === "speaker") {
    let c = state.style.characters.find((c) => c.id === el.dataset.char);
    if (!c) return;
    pickedLabel = T`${c.name}의 대사`;
    choose("characters");
    let card = $("controls").querySelector(`[data-char-name="${CSS.escape(c.id)}"]`)?.closest(".char-card");
    if (card) {
      card.classList.add("char-picked");
      flashSetting(card);
    }
  }
});
// 사진·구분선은 원래 누르면 그 설정으로 가니, 고른 것 이름만 붙인다
$("paper").addEventListener(
  "click",
  (e) => {
    let ph = e.target.closest(".photo-node[data-photo-id]");
    if (ph && !e.target.closest(".obj-tools,.photo-hover-del")) {
      let i = photoList().findIndex((x) => x.id === ph.dataset.photoId);
      pickedLabel = T`사진 ${i + 1}`;
    } else if (e.target.closest(".ornament-node") && !e.target.closest(".obj-tools")) pickedLabel = T("구분선");
  },
  true,
);

/* 5. 그린 뒤 정리 (panel()이 부른다) */
function decoratePanel() {
  let box = $("controls");
  if (!box) return;
  pickedBar(box);
  wrapLooseRuns(box);
  setupGroups(box);
  box.querySelectorAll("details.more-group").forEach((d) =>
    d.addEventListener("toggle", () => {
      advancedOpen = d.open;
      try {
        localStorage.setItem("excerpt-more-open", d.open ? "1" : "0");
      } catch (e) {}
    }),
  );
  refreshChanged();
  // 탭 설명은 제목 옆 ! 로 (설명 줄이 차지하던 자리를 설정에 돌려준다)
  let hint = TAB_HINTS[currentWhere()];
  let title = $("panelTitle");
  if (title && hint && !title.querySelector(".help")) title.insertAdjacentHTML("beforeend", " " + help(hint));
}

/* 6. ⌘K / Ctrl+K: 어디서든 설정 찾기 */
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
    let input = $("settingSearch");
    if (!input || !input.offsetParent) return;
    e.preventDefault();
    input.focus();
    input.select();
    showSearch(input.value);
  }
});
{
  let wrap = document.querySelector(".setting-search");
  if (wrap && !wrap.querySelector(".search-kbd")) {
    let k = document.createElement("kbd");
    k.className = "search-kbd";
    k.textContent = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";
    k.setAttribute("aria-hidden", "true");
    wrap.append(k);
  }
}
// 이미 그려진 설정 칸에도 한 번 적용
if ($("controls")?.children.length) decoratePanel();
// 설정 칸 제목 옆 ! 도 누르면 고양이가 설명해 준다
$("panelTitle")?.addEventListener("click", (e) => {
  let h = e.target.closest(".help");
  if (h) notice(h.dataset.help);
});

/* 7. 미리보기에서 더블클릭 → 원문 칸의 같은 자리로 가서 그 낱말을 골라 준다 */
function sourceIndexAt(e) {
  let node = null,
    off = 0;
  if (document.caretPositionFromPoint) {
    let c = document.caretPositionFromPoint(e.clientX, e.clientY);
    if (c) [node, off] = [c.offsetNode, c.offset];
  } else if (document.caretRangeFromPoint) {
    let r = document.caretRangeFromPoint(e.clientX, e.clientY);
    if (r) [node, off] = [r.startContainer, r.startOffset];
  }
  let el = node && (node.nodeType === 3 ? node.parentElement : node);
  let span = el?.closest?.("#paper [data-offset]");
  if (span && span.contains(node)) {
    // 글자 칸(span) 안에서 몇 번째 글자인지 (형광펜 등으로 안쪽이 나뉘어 있어도)
    let r = document.createRange();
    r.setStart(span, 0);
    r.setEnd(node, off);
    return Math.min(+span.dataset.offset + r.toString().length, state.text.length);
  }
  // 이름표처럼 원문 글자가 아닌 곳: 그 문단의 첫 글자로
  let p = e.target.closest?.("#paper p[data-para-index]");
  let first = p?.querySelector("[data-offset]");
  return first ? +first.dataset.offset : -1;
}
function scrollTextareaTo(t, idx) {
  let cs = getComputedStyle(t),
    m = document.createElement("div");
  for (let k of ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing", "paddingTop", "paddingLeft", "paddingRight", "wordBreak", "overflowWrap", "tabSize"]) m.style[k] = cs[k];
  Object.assign(m.style, { position: "absolute", left: "-9999px", top: "0", visibility: "hidden", whiteSpace: "pre-wrap", boxSizing: "border-box", width: t.clientWidth + "px" });
  m.textContent = t.value.slice(0, idx);
  let mark = document.createElement("span");
  mark.textContent = "​";
  m.append(mark);
  document.body.append(m);
  let y = mark.offsetTop;
  m.remove();
  t.scrollTop = Math.max(0, y - t.clientHeight / 3);
}
function goToSource(idx) {
  let t = $("text"),
    text = t.value;
  if (idx < 0 || idx > text.length) return;
  // 고른 자리의 낱말 (띄어쓰기·줄바꿈까지)
  let a = idx,
    b = idx;
  while (a > 0 && idx - a < 30 && !/\s/.test(text[a - 1])) a--;
  while (b < text.length && b - idx < 30 && !/\s/.test(text[b])) b++;
  window.getSelection()?.removeAllRanges();
  if (!t.offsetParent || innerWidth <= 760) choose("source");
  t.focus({ preventScroll: true });
  t.setSelectionRange(a, b);
  scrollTextareaTo(t, a);
  if (innerWidth <= 760) t.scrollIntoView({ block: "nearest" });
}
// 첫 번째 누름에서 자리를 기억해 둔다 (누르면 문단 막대가 생기며 화면이 밀릴 수 있어서)
let firstTap = { idx: -1, at: 0 };
$("paper").addEventListener(
  "click",
  (e) => {
    if (e.detail === 1) firstTap = { idx: sourceIndexAt(e), at: Date.now() };
  },
  true,
);
$("paper").addEventListener("dblclick", (e) => {
  if (e.target.closest("[data-pick]:not(.speaker-label), .photo-node, .ornament-node, .html-block, .para-tools, .obj-tools, select, button, input")) return;
  let idx = Date.now() - firstTap.at < 700 && firstTap.idx >= 0 ? firstTap.idx : sourceIndexAt(e);
  if (idx < 0) return;
  e.preventDefault();
  goToSource(idx);
});
