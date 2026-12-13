/* cha EXCERPT EDITOR — 원문 편집·서식 보존·맞춤법·프리셋
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
/* ───────── 원문 수정 시 서식 보존 ─────────
   바뀐 구간(앞뒤 공통 부분을 뺀 가운데)만 찾아서, 부분 서식·가림은 글자 위치를,
   문단별 화자·장 나누기·사진·구분선은 문단 번호를 새 원문에 맞게 옮긴다. */
function textDiff(a, b) {
  let start = 0,
    max = Math.min(a.length, b.length);
  while (start < max && a[start] === b[start]) start++;
  let endA = a.length,
    endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  return { start, endA, endB, delta: endB - endA };
}
function mapStart(p, d) {
  return p >= d.endA ? p + d.delta : p <= d.start ? p : d.endB;
}
function mapEnd(p, d) {
  return p <= d.start ? p : p >= d.endA ? p + d.delta : d.start;
}
function remapRanges(list, d) {
  return (list || []).map((m) => ({ ...m, start: mapStart(m.start, d), end: mapEnd(m.end, d) })).filter((m) => m.end > m.start);
}
function paraStarts(t) {
  let out = [0];
  for (let m of t.matchAll(/\n\n+/g)) out.push(m.index + m[0].length);
  return out;
}
function remapParas(oldText, newText, d) {
  let os = paraStarts(oldText),
    ns = paraStarts(newText),
    parts = oldText.split(/\n\n+/);
  return os.map((p, i) => {
    let len = parts[i].length,
      q = mapStart(p, d),
      to = 0;
    while (to + 1 < ns.length && ns[to + 1] <= q) to++;
    return { to, deleted: len ? p >= d.start && p + len <= d.endA : p >= d.start && p < d.endA };
  });
}
function remapAfterEdit(oldText, newText) {
  let d = textDiff(oldText, newText),
    pm = remapParas(oldText, newText, d),
    to = (i) => (i >= 0 && i < pm.length ? pm[i].to : -1);
  state.marks = remapRanges(state.marks, d);
  state.masks = remapRanges(state.masks, d);
  let pa = {};
  for (let [k, v] of Object.entries(state.paraAssign || {})) {
    let m = pm[k];
    if (m && !m.deleted && !(m.to in pa)) pa[m.to] = v;
  }
  state.paraAssign = pa;
  state.pageBreaks = [...new Set((state.pageBreaks || []).map(to).filter((x) => x > 0))];
  for (let x of [...photoList(), ...dividerList(), ...htmlList()]) x.at = to(x.at);
}
$("text").oninput = () => {
  let old = matches().map((m) => m[0]);
  let oldAssign = state.assign;
  if (state.text !== $("text").value) {
    remapAfterEdit(state.text, $("text").value);
    selection = null;
    activeHighlight = null;
    activePara = -1;
  }
  state.text = $("text").value;
  let now = matches().map((m) => m[0]);
  let next = {};
  let used = new Set();
  now.forEach((v, i) => {
    let j = old.findIndex((x, k) => x === v && !used.has(k));
    if (j >= 0) {
      used.add(j);
      if (oldAssign[j]) next[i] = oldAssign[j];
    }
  });
  state.assign = next;
  renderSoon();
  commit(true);
};
// 긴 글은 타자를 칠 때마다 다시 그리지 않고, 손을 잠깐 멈추면 한 번에 그린다 (휴대폰에서 입력이 밀리지 않게)
let renderSoonTimer;
function renderSoon() {
  clearTimeout(renderSoonTimer);
  let draw = () => {
    render();
    if (tab === "characters" || tab === "people") panel();
  };
  if (state.text.length < 5000) return draw();
  $("count").textContent = T`${state.text.length.toLocaleString()}자 · …`;
  renderSoonTimer = setTimeout(() => {
    renderSoonTimer = null;
    draw();
  }, 140);
  renderSoon.draw = draw;
}
// 입력 칸을 벗어나면 미뤄 둔 그리기를 바로 한다
$("text").addEventListener("blur", () => {
  if (!renderSoonTimer) return;
  clearTimeout(renderSoonTimer);
  renderSoonTimer = null;
  renderSoon.draw();
});
$("clear").onclick = () => {
  let extras = photoList().length + dividerList().length + htmlList().length;
  if ((state.text || extras) && !confirm(extras ? T("원문과 함께 사진·구분선·HTML 블록·서식을 모두 지울까요?") : T("원문을 비울까요?"))) return;
  // 원문을 비우면 본문에 딸린 것도 함께 비운다 (글자·디자인 설정과 인물은 그대로). 실행 취소 한 번으로 모두 복구되도록 한 번만 기록
  Object.assign(state, { photos: [], dividers: [], htmlBlocks: [], marks: [], masks: [], paraAssign: {}, assign: {}, pageBreaks: [] });
  selectedPhoto = selectedDivider = selectedHtml = null;
  currentPage = 0;
  $("text").value = "";
  $("text").oninput();
  panel();
  notice(T("원문과 사진·구분선·서식을 비웠어요. 실행 취소(↶)로 한 번에 되돌릴 수 있어요."));
};
/* 대사 바로 아래 빈 줄을 두고 붙은 (번역) 줄은 대사와 같은 문단으로 붙인다.
   예) 「へえ…」 + 빈 줄 + (헤에…) → 「へえ…」 줄바꿈 (헤에…) */
function joinTranslations(t) {
  return t.replace(/([」』”"’)）][ \t]*)\n[ \t]*(?:\n[ \t]*)+([（(][^\n]*[)）][ \t]*)(?=\n|$)/g, "$1\n$2");
}
$("clean").onclick = () => {
  $("text").value = joinTranslations(
    state.text
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
  $("text").oninput();
};
// 붙여 넣을 때 바로 정리: 번역 줄이 따로 떨어지지 않게
$("text").addEventListener("paste", (e) => {
  let raw = e.clipboardData?.getData("text/plain");
  if (!raw) return;
  let fixed = joinTranslations(raw.replace(/\r\n?/g, "\n"));
  if (fixed === raw) return;
  e.preventDefault();
  let t = $("text");
  t.setRangeText(fixed, t.selectionStart, t.selectionEnd, "end");
  t.oninput();
  notice(T("대사 아래 번역 줄을 대사와 같은 문단으로 붙였어요. 실행 취소(↶)로 되돌릴 수 있어요."));
});
$("done").onclick = () => choose("type");
/* 초기화: 지금 보고 있는 탭(디자인은 세부 탭)의 설정만 기본값으로. 원문·인물·사진은 건드리지 않는다 */
const resetGroups = {
  source: groups.type.filter((k) => k !== "color"),
  "type:font": [...groups.type, "parenSize", "parenColor"],
  paragraph: [...groups.paragraph, "tcy"],
  dialogue: ["speakerMode", "bilingualMode", "hideQuotes", "hideParens", "dialoguePx", "speakerPx", "quoteColor", "dialogueIndent", "dialogueGap"],
  "design:bg": ["background", "bgImage", "bgDim", "bgDimColor", "bgArea", "bgSize", "bgHeight", "bgFit", "bgPos", "bgSizeMode", "bgAspect"],
  "design:text": ["title", "subtitle", "titleMode", "titleSize", "titleAlign", "credit", "creditMode", "creditSize", "creditBook", "creditAuthor", "creditPublisher", "creditPage", "creditFormat"],
  "design:layout": groups.layout,
  "design:decor": ["pageLabel", "pageAlign", "border", "radius", "watermark", "markPos"],
};
$("reset").onclick = () => {
  let where = tab === "design" ? "design:" + designTab : subTabs[tab] ? tab + ":" + subTab[tab] : tab;
  if (where === "type:marks") {
    state.marks = [];
    state.masks = [];
    render();
    commit();
    notice(T("부분 서식과 가림을 모두 지웠어요. 실행 취소(↶)로 되돌릴 수 있어요."));
    return;
  }
  let keys = resetGroups[where];
  if (!keys) {
    notice(T("이 탭에는 초기화할 설정이 없어요."));
    return;
  }
  for (let k of keys) {
    if (k in defaults) state.style[k] = clone(defaults[k]);
    else delete state.style[k];
  }
  panel();
  render();
  commit();
  notice(T("이 탭의 설정을 처음 상태로 되돌렸어요. 실행 취소(↶)로 다시 살릴 수 있어요."));
};
$("theme").onclick = () => {
  state.dark = !state.dark;
  document.body.classList.toggle("dark", state.dark);
  persist(); // 되돌리기 기록에는 남기지 않음

};
/* 설정 전체 초기화: 모든 글자·조판·색·장식 설정을 처음으로. 원문·사진·구분선·HTML·인물 목록은 남기고, 실행 취소 한 번으로 복구 */
$("resetAll").onclick = () => {
  if (!confirm(T("모든 설정(글꼴·크기·조판·색·장식·캔버스)과 부분 서식(형광펜 등)을 처음 상태로 되돌릴까요?\n원문·사진·구분선·인물은 그대로 남아요. 실행 취소(↶)로 되돌릴 수 있어요."))) return;
  let chars = state.style.characters;
  state.style = { ...clone(defaults), characters: chars };
  state.marks = [];
  state.masks = [];
  state.pageBreaks = [];
  currentPage = 0;
  fontTab = "ko";
  panel();
  render();
  commit();
  notice(T("모든 설정을 처음 상태로 되돌렸어요. 원문과 사진은 그대로예요. 실행 취소(↶)로 되돌릴 수 있어요."));
};
$("undo").onclick = () => {
  if (history.length) {
    future.push(lastSnapshot);
    restore(history.pop());
    notice(history.length ? T`한 단계 되돌렸어요. (더 되돌릴 수 있는 기록 ${history.length}개)` : T("가장 처음 상태까지 되돌렸어요. ↷로 다시 앞으로 갈 수 있어요."));
  } else notice(T("더 되돌릴 기록이 없어요."));
};
$("redo").onclick = () => {
  if (future.length) {
    history.push(lastSnapshot);
    restore(future.pop());
    notice(future.length ? T`다시 앞으로 갔어요. (남은 기록 ${future.length}개)` : T("가장 최근 상태로 돌아왔어요."));
  } else notice(T("다시 실행할 기록이 없어요."));
};
$("minus").onclick = () => {
  zoom = Math.max(0.3, zoom - 0.1);
  layoutPreview();
};
$("plus").onclick = () => {
  zoom = Math.min(2, zoom + 0.1);
  layoutPreview();
};
$("fit").onclick = () => {
  zoom = 1;
  layoutPreview();
};
new ResizeObserver(() => requestAnimationFrame(layoutPreview)).observe($("previewarea"));
new ResizeObserver(() => requestAnimationFrame(layoutPreview)).observe($("paper"));
/* 프리셋 적용: 글자·조판 설정만 바꾸고 원문·사진·구분선 위치는 그대로 둔다.
   예전 프리셋(v1)에 들어 있던 '구분선 1개' 설정은 구분선이 하나도 없을 때만 추가해 준다.
   새 프리셋에 없는 인물로 지정된 문단만 화자 지정을 풀고, 나머지는 유지한다. */
function applyStyle(s, legacy = false) {
  state.style = withDefaults(clone(s));
  let ids = new Set(["narration", ...state.style.characters.map((c) => c.id)]);
  for (let key of ["assign", "paraAssign"]) {
    let next = {};
    for (let [k, v] of Object.entries(state[key] || {})) if (ids.has(v)) next[k] = v;
    state[key] = next;
  }
  if (legacy && s.ornament && s.ornament !== "none" && !dividerList().length) addDivider(+s.ornamentAt >= 0 ? +s.ornamentAt : -1, s.ornament);
  panel();
  render();
  commit();
}
function showPresets() {
  let built = [];
  $("presetList").innerHTML = "";
  [...built, ...presets].forEach((p, i) => {
    let row = document.createElement("div");
    row.className = "modalrow";
    let b = document.createElement("button");
    b.textContent = p.name;
    b.style.flex = "1";
    b.onclick = () => {
      applyStyle(p.style, !p.v);
      $("presetDialog").close();
      notice(T("프리셋을 적용했어요."));
    };
    row.append(b);
    if (i >= built.length) {
      let d = document.createElement("button");
      d.textContent = T("삭제");
      d.onclick = () => {
        presets.splice(i - built.length, 1);
        persist();
        showPresets();
        notice(T("프리셋을 삭제했어요."));
      };
      row.append(d);
    }
    $("presetList").append(row);
  });
}
function openPresets() {
  showPresets();
  $("presetDialog").showModal();
}
$("presets").onclick = openPresets;
$("closePreset").onclick = () => $("presetDialog").close();
$("savePreset").onclick = () => {
  let name = $("presetName").value.trim();
  if (!name) {
    notice(T("이름을 입력하세요"));
    return;
  }
  presets.push({ v: 2, name, style: clone(state.style) });
  persist();
  showPresets();
  $("presetName").value = "";
  notice(T("프리셋을 저장했어요."));
};
function encode(x) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}
function decode(x) {
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
}
async function share() {
  let data = encode({ v: 2, name: $("presetName").value.trim() || T("공유 프리셋"), style: validStyle(state.style) });
  let url = location.href.split("#")[0] + "#preset=" + data;
  if (location.protocol === "file:") {
    notice(T("웹에 배포하면 다른 기기에서 공유 링크를 열 수 있어요."));
  }
  try {
    if (navigator.share && location.protocol === "https:") {
      await navigator.share({ title: T("EXCERPT 프리셋"), url });
      return;
    }
    if (navigator.clipboard && location.protocol !== "file:") {
      await navigator.clipboard.writeText(url);
      notice(T("공유 링크 복사됨"));
      return;
    }
  } catch (e) {
    if (e.name === "AbortError") return;
  }
  prompt(T("공유 링크를 복사하세요 (웹 배포 주소 필요)"), url);
}
$("share").onclick = $("sharePreset").onclick = share;
function validStyle(o) {
  if (!o || typeof o !== "object") return null;
  let s = clone(defaults);
  Object.keys(defaults).forEach((k) => {
    if (typeof defaults[k] === "number" && typeof o[k] === "number" && Number.isFinite(o[k])) s[k] = o[k];
    else if (typeof defaults[k] === "boolean" && typeof o[k] === "boolean") s[k] = o[k];
    else if (typeof defaults[k] === "string" && typeof o[k] === "string") s[k] = o[k].slice(0, 500);
  });
  s.width = Math.max(320, Math.min(2400, s.width));
  s.widthScale = Math.max(70, Math.min(130, s.widthScale));
  s.size = Math.max(10, Math.min(64, s.size));
  s.line = Math.max(1, Math.min(3, s.line));
  s.weight = Math.max(100, Math.min(900, Math.round((+s.weight || 400) / 100) * 100));
  s.dialogueIndent = Math.max(0, Math.min(120, +s.dialogueIndent || 0));
  s.dialogueGap = Math.max(0, Math.min(60, +s.dialogueGap || 0));
  for (let k of ["padding", "top", "bottom"]) s[k] = Math.max(0, Math.min(150, s[k]));
  for (let k of ["color", "background", "accentColor"]) if (!/^#[0-9a-f]{6}$/i.test(s[k] || "")) s[k] = defaults[k];
  s.bgImage = "";
  if (!["char", "word"].includes(s.wordBreak)) s.wordBreak = "char";
  for (let k of ["penColor", "penText"]) if (!/^#[0-9a-f]{6}$/i.test(s[k] || "")) s[k] = defaults[k];
  s.penOpacity = Math.max(0.1, Math.min(1, +s.penOpacity || defaults.penOpacity));
  if (!["full", "half", "thin", "wave", "hand", "round"].includes(s.penMode)) s.penMode = defaults.penMode;
  if (s.bgDimColor && !/^#[0-9a-f]{6}$/i.test(s.bgDimColor)) s.bgDimColor = "";
  // 대사·이름 크기: 예전 공유 링크(pt)는 보이는 크기 그대로 px로
  for (let [pt, px] of [
    ["dialoguePt", "dialoguePx"],
    ["speakerPt", "speakerPx"],
  ]) {
    let v = typeof o[px] === "number" && Number.isFinite(o[px]) ? o[px] : typeof o[pt] === "number" && Number.isFinite(o[pt]) ? (o[pt] * 4) / 3 : null;
    s[px] = v == null ? null : Math.max(8, Math.min(96, Math.round(v * 100) / 100));
    delete s[pt];
  }
  if (Array.isArray(o.characters))
    s.characters = o.characters
      .slice(0, 100)
      .filter((c) => c && typeof c.id === "string" && typeof c.name === "string" && /^#[0-9a-f]{6}$/i.test(c.color))
      .map((c) => {
        let out = { id: c.id.slice(0, 80), name: c.name.slice(0, 80), color: c.color };
        if (/^#[0-9a-f]{6}$/i.test(c.nameColor)) out.nameColor = c.nameColor;
        if (["circle", "square", "rounded"].includes(c.avatarShape)) out.avatarShape = c.avatarShape;
        if (c.side === "right") out.side = "right";
        if (typeof c.sub === "string" && c.sub.trim()) out.sub = c.sub.slice(0, 40);
        return out;
      });
  return s;
}
