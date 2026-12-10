/* cha EXCERPT EDITOR — 구분선·사진·도구막대·끌어서 옮기기
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
/* ───────── 구분선 (여러 개) ───────── */
const DIVIDER_SHAPES = {
  solid: '<path d="M0 9H200"/>',
  short: '<path d="M0 9H200"/>',
  dots: Array.from({ length: 11 }, (_, i) => '<circle cx="' + (5 + i * 19) + '" cy="9" r="2" fill="currentColor" stroke="none"/>').join(""),
  dash: '<path d="M0 9H200" stroke-dasharray="12 8"/>',
  double: '<path d="M0 6H200 M0 12H200"/>',
  stars: '<text x="100" y="14" text-anchor="middle" fill="currentColor" stroke="none" font-size="16">＊ ＊ ＊</text>',
  diamond: '<path d="M0 9H88 M112 9H200 M100 3L106 9L100 15L94 9Z"/>',
  center: '<path d="M0 9H88 M112 9H200"/><circle cx="100" cy="9" r="3" fill="currentColor"/>',
};
const dividerKinds = [
  ["solid", T("실선")],
  ["dots", T("점선")],
  ["dash", T("파선")],
  ["double", T("이중선")],
  ["stars", T("별표")],
  ["diamond", T("마름모")],
  ["center", T("중앙점")],
  ["short", T("짧은 선")],
];
let selectedDivider = null;
function dividerList() {
  return state.dividers || (state.dividers = []);
}
function defaultDividerKind() {
  return DIVIDER_SHAPES[state.style.ornament] ? state.style.ornament : "solid";
}
function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function addDivider(at, kind) {
  let spot = typeof at === "object" && at ? at : { at: at ?? -1, tail: false },
    d = { id: newId(), at: spot.at, kind: kind || defaultDividerKind(), ...(spot.tail ? { tail: true } : {}) };
  dividerList().push(d);
  selectedDivider = d.id;
  return d;
}
function dividerNode(d, interactive) {
  let o = document.createElement("div"),
    kind = DIVIDER_SHAPES[d.kind] ? d.kind : "solid";
  o.className = "ornament-node";
  // 세로쓰기에서는 줄이 세로로 흐르므로 구분선도 세로로 세운다 (같은 모양을 90도 돌림)
  let vertical = state.style.writing === "vertical",
    len = kind === "short" ? 18 : 40;
  o.style.cssText = vertical
    ? `margin:auto ${d.gap ?? 12}px;height:${len}%;width:18px;text-align:center;color:${state.style.color}`
    : `margin:${d.gap ?? 12}px auto;width:${len}%;height:18px;text-align:center;color:${state.style.color}`;
  o.innerHTML = vertical
    ? '<svg width="100%" height="100%" viewBox="0 0 18 200"><g transform="translate(18 0) rotate(90)" stroke="currentColor" stroke-width="1.4" fill="none">' +
      DIVIDER_SHAPES[kind] +
      "</g></svg>"
    : '<svg width="100%" height="100%" viewBox="0 0 200 18"><g stroke="currentColor" stroke-width="1.4" fill="none">' +
      DIVIDER_SHAPES[kind] +
      "</g></svg>";
  if (interactive) {
    o.dataset.dividerId = d.id;
    o.title = T("끌어서 이동 · 누르면 설정");
    o.classList.add("is-movable");
    if (selectedDivider === d.id) {
      o.classList.add("divider-selected");
      o.append(objectTools("divider", d.id));
    }
    o.onpointerdown = (e) => armDrag(e, { kind: "divider", id: d.id, el: o, longPress: true });
    o.onclick = (e) => {
      e.stopPropagation();
      selectedDivider = d.id;
      activePara = -1;
      choose("divider");
      render();
    };
  }
  return o;
}

/* ───────── 사진 ───────── */
let selectedPhoto = null;
function photoList() {
  return state.photos || [];
}
function photoAt(i) {
  return photoList().filter((x) => x.at === i);
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (e.target.closest("#controls,#mobileParaBar")) return;
    if (!e.target.closest(".photo-node")) {
      selectedPhoto = null;
      document.querySelectorAll(".photo-selected").forEach((n) => n.classList.remove("photo-selected"));
    }
    // 구분선·HTML 블록 선택도 다른 곳을 누르면 풀린다
    if ((selectedDivider && !e.target.closest(".ornament-node")) || (selectedHtml && !e.target.closest(".html-block"))) {
      if (!e.target.closest(".ornament-node")) selectedDivider = null;
      if (!e.target.closest(".html-block")) selectedHtml = null;
      document.querySelectorAll("#paper .divider-selected").forEach((n) => n.classList.remove("divider-selected"));
      document.querySelectorAll(".divider-row.active,.html-row.active").forEach((n) => n.classList.remove("active"));
    }
    // 선택이 풀린 대상의 도구막대도 지운다
    document.querySelectorAll("#paper .obj-tools").forEach((t) => {
      let k = t.dataset.kind;
      if ((k === "photo" && !selectedPhoto) || (k === "html" && !selectedHtml) || (k === "divider" && !selectedDivider)) t.remove();
    });
  },
  true,
);
function photoNode(x, interactive) {
  let vertical = state.style.writing === "vertical",
    box = document.createElement("figure"),
    wrap = !vertical && (x.align === "wrap-left" || x.align === "wrap-right");
  box.className = "photo-node" + (wrap ? " " + x.align : "");
  box.style.width = x.width + "%";
  if (vertical) {
    // 세로쓰기: 크기(%)는 세로 줄 길이 기준, 사진 앞뒤 여백은 좌우로
    Object.assign(box.style, { width: "auto", height: x.width + "%", display: "block", margin: `auto ${x.gap}px` });
  } else if (wrap) {
    let side = x.align === "wrap-left" ? "Right" : "Left";
    box.style.cssFloat = x.align === "wrap-left" ? "left" : "right";
    box.style.margin = "4px 0 " + x.gap + "px 0";
    box.style["margin" + side] = Math.max(x.gap, 8) + "px";
  } else {
    box.style.marginTop = box.style.marginBottom = x.gap + "px";
    box.style.marginLeft = x.align === "left" ? "0" : "auto";
    box.style.marginRight = x.align === "right" ? "0" : "auto";
  }
  let im = document.createElement("img");
  im.src = mediaSrc(x.src);
  im.alt = "";
  im.draggable = false;
  im.style.cssText =
    "display:block;width:100%;height:auto;box-sizing:border-box;object-fit:cover;border:" +
    (x.line === "none" ? 0 : x.border) +
    "px " +
    x.line +
    " " +
    x.color +
    ";border-radius:" +
    x.radius +
    "px";
  im.style.aspectRatio = String(x.crop || x.aspect);
  if (vertical) Object.assign(im.style, { width: "auto", height: "100%" });
  box.append(im);
  if (!interactive) return box;
  box.dataset.photoId = x.id;
  box.classList.add("is-movable");
  if (selectedPhoto === x.id) box.classList.add("photo-selected");
  for (let edge of ["left", "right", "top", "bottom", "corner"]) {
    let h = document.createElement("span");
    h.className = "photo-handle " + edge;
    h.onpointerdown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      h.setPointerCapture(e.pointerId);
      let rect = im.getBoundingClientRect(),
        startX = e.clientX,
        startY = e.clientY,
        oldWidth = x.width,
        parentWidth = box.parentElement.getBoundingClientRect().width;
      h.onpointermove = (ev) => {
        let w = rect.width,
          ht = rect.height;
        if (edge === "corner") {
          // 모서리: 비율은 그대로 두고 크기만 바꾼다
          let ar = rect.width / rect.height,
            dx = ev.clientX - startX,
            dy = (ev.clientY - startY) * ar,
            d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
          w = Math.max(parentWidth * 0.1, Math.min(parentWidth, rect.width + d));
          x.width = Math.max(10, Math.min(100, (oldWidth * w) / rect.width));
          box.style.width = x.width + "%";
          return;
        }
        if (edge === "left" || edge === "right") {
          w = Math.max(parentWidth * 0.1, Math.min(parentWidth, rect.width + (ev.clientX - startX) * (edge === "left" ? -1 : 1)));
          x.width = Math.max(10, Math.min(100, (oldWidth * w) / rect.width));
          box.style.width = x.width + "%";
        } else ht = Math.max(20, Math.min(2000, rect.height + (ev.clientY - startY) * (edge === "top" ? -1 : 1)));
        x.crop = w / ht;
        im.style.aspectRatio = String(x.crop);
      };
      let finish = () => {
        h.onpointermove = null;
        selectedPhoto = x.id;
        render();
        panel();
        commit();
      };
      h.onpointerup = finish;
      h.onpointercancel = finish;
    };
    box.append(h);
  }
  box.onpointerdown = (e) => {
    if (e.target.closest(".photo-handle")) return;
    armDrag(e, { kind: "photo", id: x.id, el: box, longPress: true });
  };
  box.oncontextmenu = (e) => {
    if (drag) e.preventDefault();
  };
  box.onclick = (e) => {
    e.stopPropagation();
    selectedPhoto = x.id;
    activePara = -1;
    choose("images");
    render();
  };
  if (selectedPhoto === x.id) box.append(objectTools("photo", x.id));
  else {
    // 마우스를 올리면 바로 지울 수 있는 작은 × (선택하지 않아도 됨 — 감싸기 사진처럼 고르기 어려운 경우)
    let del = document.createElement("button");
    del.type = "button";
    del.className = "photo-hover-del";
    del.textContent = "×";
    del.title = T("사진 삭제");
    del.setAttribute("aria-label", T("사진 삭제"));
    del.onpointerdown = (e) => e.stopPropagation();
    del.onclick = (e) => {
      e.stopPropagation();
      e.preventDefault();
      deleteObject("photo", x.id);
    };
    box.append(del);
  }
  return box;
}

/* ───────── 사진·HTML·구분선 도구막대 (누르면 대상 위에, 모바일은 아래 막대에) ───────── */
function objList(kind) {
  return kind === "photo" ? photoList() : kind === "html" ? htmlList() : dividerList();
}
// ── 장 끝 자리 ──
// 물건의 자리(at)는 '그 문단 앞'이다. 그런데 장이 나뉘는 곳(다음 장 첫 문단 앞)에는 두 자리가 있다:
// 이 장의 맨 아래(tail: true)와 다음 장의 맨 위(tail: false).
function isPageStart(at) {
  return at > 0 && pageRanges().some(([a]) => a === at);
}
// 새로 넣는 구분선·사진·HTML 블록의 자리: 지금 보고 있는 장 안에
// (고른 문단이 이 장에 있으면 그 앞, 아니면 이 장의 맨 아래)
function anchorHere() {
  let ranges = pageRanges(),
    [a, z] = ranges[Math.min(currentPage, ranges.length - 1)] || [0, paraTotal()];
  if (activePara >= a && activePara < z) return { at: activePara, tail: false };
  return z >= paraTotal() ? { at: -1, tail: false } : { at: z, tail: true };
}
// 물건을 옮겨 다른 장으로 넘어가면 그 장을 따라가서 보여 준다
function followAnchor(at, tail = false) {
  let ranges = pageRanges(),
    n = paraTotal(),
    p = tail && isPageStart(at) ? at - 1 : at,
    i = p < 0 || p >= n ? ranges.length - 1 : ranges.findIndex(([a, z]) => p >= a && p < z);
  if (i >= 0 && i !== currentPage) currentPage = i;
}
function moveObject(kind, id, dir) {
  let x = objList(kind).find((o) => o.id === id),
    n = paraTotal();
  if (!x) return;
  let pos = x.at < 0 || x.at >= n ? n : x.at;
  if (dir > 0) {
    if (x.tail && isPageStart(pos)) x.tail = false; // 장 맨 아래 → 다음 장 맨 위
    else if (isPageStart(pos + 1)) (pos = pos + 1), (x.tail = true); // 마지막 문단 앞 → 이 장 맨 아래
    else (pos = Math.min(n, pos + 1)), (x.tail = false);
  } else {
    if (x.tail && isPageStart(pos)) (pos = pos - 1), (x.tail = false); // 장 맨 아래 → 마지막 문단 앞
    else if (!x.tail && isPageStart(pos)) x.tail = true; // 다음 장 맨 위 → 앞 장 맨 아래
    else (pos = Math.max(0, pos - 1)), (x.tail = false);
  }
  x.at = pos >= n ? -1 : pos;
  if (x.at < 0) x.tail = false;
  followAnchor(x.at, x.tail);
  render();
  panel();
  commit();
}
function resizeObject(kind, id, d) {
  let x = objList(kind).find((o) => o.id === id);
  if (!x) return;
  x.width = Math.max(10, Math.min(100, Math.round((x.width ?? 100) + d)));
  render();
  panel();
  commit();
}
function deleteObject(kind, id) {
  if (kind === "photo") {
    state.photos = photoList().filter((o) => o.id !== id);
    selectedPhoto = null;
  } else if (kind === "html") {
    state.htmlBlocks = htmlList().filter((o) => o.id !== id);
    selectedHtml = null;
  } else {
    state.dividers = dividerList().filter((o) => o.id !== id);
    selectedDivider = null;
  }
  render();
  panel();
  commit();
  notice({ photo: T("사진을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요."), html: T("HTML 블록을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요."), divider: T("구분선을 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요.") }[kind]);
}
function objectTools(kind, id) {
  let tools = document.createElement("span"),
    sep = () => tools.append(Object.assign(document.createElement("i"), { className: "tool-sep" })),
    act = (label, long, fn, cls) => {
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.title = long;
      b.setAttribute("aria-label", long);
      b.dataset.long = long;
      if (cls) b.className = cls;
      b.onpointerdown = (e) => e.stopPropagation();
      b.onclick = (e) => {
        e.stopPropagation();
        e.preventDefault();
        fn();
      };
      tools.append(b);
    };
  tools.className = "para-tools obj-tools";
  tools.dataset.kind = kind;
  act("↑", T("한 문단 위로"), () => moveObject(kind, id, -1));
  act("↓", T("한 문단 아래로"), () => moveObject(kind, id, 1));
  if (kind !== "divider") {
    sep();
    act("−", T("작게"), () => resizeObject(kind, id, -10));
    act("+", T("크게"), () => resizeObject(kind, id, 10));
  }
  sep();
  act(T("설정"), T("설정 열기"), () => choose(kind === "photo" ? "images" : kind), "text-btn");
  act("×", T("삭제"), () => deleteObject(kind, id), "danger");
  return tools;
}

/* ───────── 모바일 문단 도구 막대 ───────── */
function syncMobilePara() {
  // 모바일 문단 막대: PC 도구막대와 같은 어두운 한 줄 막대 — [n번] [화자] | [↑][↓] | [새 장][삭제] | [닫기]
  let bar = $("mobileParaBar");
  bar.replaceChildren();
  bar.hidden = true;
  if (!matchMedia("(max-width:760px)").matches) return;
  let tools, labelText;
  if (activePara >= 0) {
    tools = $("paper").querySelector('p[data-para-index="' + activePara + '"]')?.querySelector(".para-tools");
    labelText = T`${activePara + 1}번`;
  } else {
    tools = $("paper").querySelector(".obj-tools");
    labelText = { photo: T("사진"), html: "HTML", divider: T("구분선") }[tools?.dataset.kind];
  }
  if (!tools) return;
  let row = document.createElement("div"),
    sep = () => row.append(Object.assign(document.createElement("i"), { className: "tool-sep" }));
  row.className = "mobile-para-actions";
  let label = document.createElement("span");
  label.textContent = labelText;
  label.className = "mobile-para-label";
  row.append(label);
  for (let el of tools.children) {
    if (el.classList.contains("grip")) continue;
    if (el.classList.contains("tool-sep")) {
      sep();
      continue;
    }
    let copy = el.cloneNode(true);
    if (el.tagName === "SELECT") {
      copy.value = el.value;
      copy.onchange = () => {
        el.value = copy.value;
        el.onchange();
      };
    } else {
      if (el.classList.contains("danger")) copy.textContent = T("삭제");
      copy.onclick = (e) => el.onclick(e);
    }
    row.append(copy);
  }
  sep();
  let close = document.createElement("button");
  close.type = "button";
  close.textContent = T("닫기");
  close.className = "close-btn";
  close.setAttribute("aria-label", T("문단 선택 해제"));
  close.onclick = () => {
    activePara = -1;
    selectedPhoto = selectedHtml = selectedDivider = null;
    render();
  };
  row.append(close);
  bar.append(row);
  bar.hidden = false;
}

/* ───────── 끌어서 옮기기 (마우스·터치·펜 공통) ─────────
   HTML5 drag & drop은 아이폰에서 동작하지 않아 포인터 이벤트로 통일.
   터치는 길게 눌러야 시작해서 화면 스크롤과 충돌하지 않음. */
let drag = null,
  suppressClickUntil = 0;
// 새로 손가락·마우스를 누르면 새 동작이므로, 앞선 끌기 뒤의 클릭 무시는 풀어 준다
document.addEventListener("pointerdown", () => (suppressClickUntil = 0), true);
function armDrag(e, info) {
  if (e.button !== 0 || drag) return;
  drag = { ...info, x: e.clientX, y: e.clientY, active: false, touch: e.pointerType === "touch", pointerId: e.pointerId, drop: null };
  if (drag.touch && info.longPress)
    drag.timer = setTimeout(() => {
      if (drag && !drag.active) {
        activateDrag();
        navigator.vibrate?.(12);
      }
    }, 380);
  else if (drag.touch) activateDrag();
}
function activateDrag() {
  drag.active = true;
  activePara = -1;
  window.getSelection()?.removeAllRanges();
  $("paper").classList.add("ornament-dragging");
  drag.el?.classList.add("drag-source");
}
function endDrag() {
  if (!drag) return;
  clearTimeout(drag.timer);
  drag.el?.classList.remove("drag-source");
  $("paper").classList.remove("ornament-dragging");
  clearOrnamentGuide();
  drag = null;
}
// 끄는 중인 것을 뺀 블록들 중, 문단 경계보다 더 가까운 블록 경계가 있으면 그 블록 앞/뒤를 고른다
function objectDropTarget(clientX, clientY, paraTarget) {
  let vertical = state.style.writing === "vertical",
    best = null,
    dist = Infinity;
  if (paraTarget) {
    let r = paraTarget.row.getBoundingClientRect();
    dist = vertical ? Math.abs(clientX - (paraTarget.after ? r.left : r.right)) : Math.abs(clientY - (paraTarget.after ? r.bottom : r.top));
  }
  for (let el of $("paper").querySelectorAll(".ornament-node[data-divider-id], .html-block[data-html-id], .photo-node[data-photo-id]")) {
    let kind = el.dataset.dividerId ? "divider" : el.dataset.htmlId ? "html" : "photo",
      id = el.dataset.dividerId || el.dataset.htmlId || el.dataset.photoId,
      o = objList(kind).find((x) => x.id === id);
    if (!o || (kind === drag.kind && id === drag.id) || String(o.align || "").startsWith("wrap")) continue;
    let r = el.getBoundingClientRect();
    for (let after of [false, true]) {
      let d = vertical
        ? Math.abs(clientX - (after ? r.left : r.right)) + Math.max(0, r.top - clientY, clientY - r.bottom)
        : Math.abs(clientY - (after ? r.bottom : r.top)) + Math.max(0, r.left - clientX, clientX - r.right);
      if (d < dist - 2) {
        dist = d;
        best = { row: el, after, obj: { kind, id }, index: o.at };
      }
    }
  }
  return best || paraTarget;
}
// 같은 자리 묶음 안에서 x를 기준 블록(ref) 앞/뒤, 또는 묶음 맨 위/맨 아래로 넣고 순서를 0,1,2…로 다시 매긴다
function placeInGroup(kind, x, at, ref, after, edge) {
  x.at = at;
  let group = objectsAt(at < 0 ? -1 : at).filter((g) => g.o !== x && !!g.o.tail === !!x.tail);
  let i = ref ? group.findIndex((g) => g.kind === ref.kind && g.o.id === ref.id) + (after ? 1 : 0) : edge === "top" ? 0 : group.length;
  group.splice(Math.max(0, i), 0, { kind, o: x });
  group.forEach((g, n) => (g.o.order = n));
}
function dropTarget(clientX, clientY) {
  let rows = [...$("paper").querySelectorAll("p[data-para-index]")];
  if (!rows.length) return null;
  let best = null,
    dist = Infinity;
  let vertical = state.style.writing === "vertical";
  for (let row of rows) {
    let rect = row.getBoundingClientRect();
    for (let after of [false, true]) {
      let d = vertical
        ? Math.abs(clientX - (after ? rect.left : rect.right)) + Math.max(0, rect.top - clientY, clientY - rect.bottom)
        : Math.abs(clientY - (after ? rect.bottom : rect.top)) + Math.max(0, rect.left - clientX, clientX - rect.right);
      if (d < dist) {
        dist = d;
        best = { row, after };
      }
    }
  }
  return best && { row: best.row, after: best.after, index: +best.row.dataset.paraIndex + (best.after ? 1 : 0) };
}
document.addEventListener(
  "pointermove",
  (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    let moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if (!drag.active) {
      if (drag.touch) {
        if (moved > 8) endDrag();
        return;
      }
      if (moved < 4) return;
      activateDrag();
    }
    e.preventDefault();
    if (drag.kind === "photo") {
      let t = photoDropTarget(e.clientX, e.clientY);
      if (t && t.key !== drag.drop?.key) {
        clearOrnamentGuide();
        if (t.wrap) t.row.classList.add("drop-wrap-" + t.wrap);
        else t.row.classList.add(t.after ? "drop-after" : "drop-before", "guide-" + t.side);
        drag.drop = t;
      }
    } else {
      let t = dropTarget(e.clientX, e.clientY);
      // 구분선·HTML은 다른 블록(구분선·사진·HTML) 바로 위나 아래에도 놓을 수 있다
      if (t && drag.kind !== "para") t = objectDropTarget(e.clientX, e.clientY, t);
      if (t && (!drag.drop || drag.drop.index !== t.index || drag.drop.row !== t.row || drag.drop.after !== t.after)) {
        clearOrnamentGuide();
        t.row.classList.add(t.obj ? (t.after ? "drop-obj-after" : "drop-obj-before") : t.after ? "drop-after" : "drop-before");
        drag.drop = t;
      }
    }
    let area = $("previewarea").getBoundingClientRect();
    if (e.clientY < area.top + 36) $("previewarea").scrollTop -= 12;
    else if (e.clientY > area.bottom - 36) $("previewarea").scrollTop += 12;
  },
  { passive: false },
);
document.addEventListener(
  "touchmove",
  (e) => {
    if (drag?.active) e.preventDefault();
  },
  { passive: false },
);
document.addEventListener("pointerup", (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  let d = drag;
  endDrag();
  if (!d.active) return;
  suppressClickUntil = Date.now() + 400;
  if (!d.drop) return;
  let total = paraTotal(),
    b = d.drop.index;
  if (d.kind === "para") {
    let to = b > d.from ? b - 1 : b;
    if (to !== d.from) movePara(d.from, Math.min(to, total - 1));
    return;
  }
  let dest = b >= total ? -1 : b,
    tail = !!d.drop.after && !d.drop.obj && isPageStart(b);
  if (d.kind === "photo") {
    let x = photoList().find((x) => x.id === d.id);
    if (x) {
      let side = { left: T("왼쪽"), center: T("가운데"), right: T("오른쪽") };
      if (d.drop.wrap) {
        x.at = d.drop.index;
        x.align = "wrap-" + d.drop.wrap;
        if (x.width > 60) x.width = 40;
        notice(T`사진을 ${d.drop.index + 1}번째 문단 ${side[d.drop.wrap]}에 두고 글이 옆으로 흐르게 했어요.`);
      } else {
        x.at = dest;
        x.tail = tail || undefined;
        x.align = d.drop.side;
        notice(T`사진을 ${side[d.drop.side]} 정렬로 옮겼어요.`);
      }
    }
  } else if (d.kind === "divider" || d.kind === "html") {
    let x = objList(d.kind).find((x) => x.id === d.id);
    if (x) {
      if (d.drop.obj) {
        let ref = objList(d.drop.obj.kind).find((o) => o.id === d.drop.obj.id);
        x.tail = ref.tail || undefined;
        placeInGroup(d.kind, x, ref.at < 0 || ref.at >= total ? -1 : ref.at, d.drop.obj, d.drop.after);
      } else {
        // 문단 바로 뒤(=다음 문단 앞 묶음의 맨 위) 또는 문단 바로 앞(=묶음의 맨 아래)
        x.tail = tail || undefined;
        placeInGroup(d.kind, x, dest, null, false, d.drop.after ? "top" : "bottom");
      }
    }
  }
  render();
  panel();
  commit();
});
document.addEventListener("pointercancel", (e) => {
  if (drag && e.pointerId === drag.pointerId) endDrag();
});
document.addEventListener(
  "click",
  (e) => {
    // 끌기가 끝나며 생기는 클릭 한 번만 무시 (미리보기 안에서만)
    if (Date.now() < suppressClickUntil && e.target.closest("#paper")) {
      e.stopPropagation();
      e.preventDefault();
    }
    suppressClickUntil = 0;
  },
  true,
);
