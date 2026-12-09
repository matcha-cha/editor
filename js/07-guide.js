/* ───────── 쉽게 찾기: 탭 설명 · 설정 찾기 · 도움말 · 빈 화면 안내 ───────── */

// 탭(세부 탭)마다 한 줄 설명 — 설정 칸 제목 아래와 도움말에 같이 쓴다
const TAB_HINTS = {
  source: T("글을 붙여 넣고 다듬어요. 빈 줄 하나가 문단 하나예요."),
  theme: T("색상 테마는 색만, 완성형 조판은 글꼴·문단·제목 모양만 바꿔요. 둘은 서로 건드리지 않아요."),
  "type:font": T("본문 글꼴·크기·줄 간격·색을 정해요. 덜 쓰는 칸은 '더 보기'에 있어요."),
  "type:marks": T("미리보기에서 글을 끌어 고른 부분에 형광펜·방점·블러를 줘요."),
  paragraph: T("정렬, 문단 간격, 들여쓰기, 단 구성(2단), 쓰기 방향(세로쓰기)을 정해요."),
  dialogue: T("대사·이름 크기, 따옴표·괄호 숨기기, 대사 디자인을 정해요."),
  people: T("인물마다 이름색·대사색·아이콘을 정해요. 원문에 ‘이름 | “대사”’로 쓰면 이어져요."),
  "insert:photo": T("사진을 넣고, 미리보기에서 끌어서 자리를 옮겨요."),
  "insert:divider": T("문단 사이에 구분선을 넣어요."),
  "insert:html": T("직접 쓴 HTML 조각(표, 상자 등)을 넣어요."),
  "design:layout": T("캔버스 가로·비율·여백과 페이지 자동 나누기를 정해요."),
  "design:bg": T("배경색, 페이지 전체 배경 사진, 글 옆·위아래를 채우는 삽화 칸을 정해요."),
  "design:text": T("제목·부제목과 출처(책 제목·저자·출판사)를 정해요."),
  "design:decor": T("페이지 테두리·모서리, 페이지 번호, 서명·워터마크를 정해요."),
};
const TAB_SUMMARY = {
  source: T("글 붙여 넣기, 맞춤법, 공백 정리"),
  theme: T("색상 테마, 완성형 조판"),
  type: T("글꼴·크기·색, 부분 서식(형광펜·방점·블러)"),
  paragraph: T("정렬·문단 간격·들여쓰기·2단·세로쓰기"),
  dialogue: T("대사 모양, 화자 표시"),
  people: T("인물별 색·아이콘·말풍선 위치"),
  insert: T("사진, 구분선, HTML"),
  design: T("캔버스 크기·비율·여백, 배경색·배경 사진·삽화, 제목·출처, 테두리·페이지 번호·워터마크"),
};
function currentWhere() {
  return tab === "design" ? "design:" + designTab : subTabs[tab] ? tab + ":" + subTab[tab] : tab;
}
function updatePanelHint() {
  let el = $("panelHint");
  if (el) el.textContent = TAB_HINTS[currentWhere()] || "";
}

/* 설정 찾기: 모든 탭의 설정 이름을 모아 두고, 고르면 그 탭으로 가서 해당 칸을 반짝 표시한다 */
const SEARCH_PLACES = [
  ["source"],
  ["theme"],
  ["type", "font"],
  ["type", "marks"],
  ["paragraph"],
  ["dialogue"],
  ["people"],
  ["insert", "photo"],
  ["insert", "divider"],
  ["insert", "html"],
  ["design", "layout"],
  ["design", "bg"],
  ["design", "text"],
  ["design", "decor"],
];
const DESIGN_SUBS = { layout: T("캔버스"), bg: T("배경"), text: T("제목·출처"), decor: T("장식") };
// 사람마다 다르게 부르는 이름
const SEARCH_SYNONYMS = {
  행간: [T("줄 간격")],
  자간: [T("글자 간격")],
  장평: [T("글자 폭")],
  어간: [T("단어 간격")],
  병기: [T("원문 + 번역 대사")],
  번역: [T("원문 + 번역 대사")],
  배치: [T("캔버스")],
  삽화: [T("사진 칸 · 배경 사진")],
  드롭캡: [T("첫 글자 크게 (드롭캡)")],
  지문: [T("서술 (지문)"), T("본문 색")],
  서술: [T("본문 색")],
  견본: [T("스타일 견본")],
  줄간격: [T("줄 간격")],
  단어: [T("줄바꿈")],
  어절: [T("줄바꿈")],
  끊김: [T("줄바꿈")],
  개행: [T("줄바꿈")],
  줄사이: [T("줄 간격")],
  폰트: [T("글꼴")],
  서체: [T("글꼴")],
  글씨: [T("글꼴"), T("크기")],
  글씨크기: [T("크기")],
  글자크기: [T("크기")],
  사이즈: [T("크기")],
  하이라이트: [T("형광펜")],
  강조: [T("형광펜"), T("방점"), T("굵게")],
  모자이크: [T("블러"), T("가림")],
  가리기: [T("블러"), T("가림")],
  배경색: [T("배경")],
  바탕: [T("배경")],
  이미지: [T("사진")],
  그림: [T("사진"), T("삽화")],
  일러스트: [T("삽화")],
  선: [T("구분선")],
  간격: [T("문단 간격"), T("줄 간격"), T("글자 간격")],
  비율: [T("캔버스 비율")],
  세로: [T("세로쓰기"), T("쓰기 방향")],
  두단: [T("단 나누기")],
  "2단": [T("단 나누기")],
  작가: [T("저자")],
  지은이: [T("저자")],
  책: [T("책 제목"), T("출처")],
  화자: [T("이름 크기"), T("대사 디자인"), T("인물")],
  이름: [T("이름 크기"), T("이름색")],
  말풍선: [T("대사 디자인"), T("말풍선")],
  컬러: [T("색")],
  글자색: [T("본문 색"), T("글자색")],
  서명: [T("워터마크")],
  쪽번호: [T("페이지 번호")],
  쪽: [T("페이지 번호")],
  페이지: [T("페이지")],
  장: [T("페이지 자동 나누기")],
  나누기: [T("페이지 자동 나누기")],
  너비: [T("캔버스 가로")],
  가로: [T("캔버스 가로")],
  높이: [T("캔버스 비율"), T("세로쓰기 높이")],
  조판: [T("스타일 견본")],
  프리셋: [T("스타일 견본")],
};
let searchIndex = null;
const norm = (x) => String(x || "").replace(/\s+/g, "").replace(/[()·:：.,?!]/g, "").toLowerCase();
function placeName(t, k) {
  let n = tabs.find((x) => x[0] === t)[1];
  if (k) n += " › " + (t === "design" ? DESIGN_SUBS[k] : subTabs[t].find((x) => x[0] === k)[1]);
  return n;
}
function buildSearchIndex() {
  let keep = { tab, subTab: { ...subTab }, designTab },
    out = [],
    seen = new Set();
  for (let [t, k] of SEARCH_PLACES) {
    let html = "";
    try {
      if (k && t === "design") designTab = k;
      else if (k) subTab[t] = k;
      tab = t;
      html = panelHTML(t);
    } catch (e) {
      continue;
    }
    let doc = new DOMParser().parseFromString("<div>" + html + "</div>", "text/html"),
      group = "";
    let clean = (el) => {
      let c = el.cloneNode(true);
      c.querySelectorAll(".help,.old-name,input,select,textarea,.sm-demo").forEach((x) => x.remove());
      c.querySelectorAll("*").forEach((x) => x.append(" "));
      return c.textContent.replace(/\s+/g, " ").trim();
    };
    let add = (text, el, low) => {
      text = String(text || "").replace(/\s+/g, " ").trim();
      if (!text || text.length < 2 || text.length > 40 || /^[−+×↑↓‹›]+$/.test(text)) return;
      let key = t + ":" + (k || "") + ":" + text;
      if (seen.has(key)) return;
      seen.add(key);
      let alt = el.querySelector?.(".old-name")?.textContent || "",
        dk = el.closest?.(".field,.toggle-chip")?.querySelector("[data-key]")?.dataset.key || "";
      out.push({ text, alt, key: dk, t, k, group, sel: el.tagName.toLowerCase(), low: !!low });
    };
    // 탭 이름 자체도 찾을 수 있게
    add(placeName(t, k).split(" › ").pop(), { tagName: "h2" });
    doc.body.querySelectorAll("h3,h4,summary,label,legend,button,.toggle-chip span,.field select option").forEach((el) => {
      if (el.closest(".sub-tabs,.design-tabs")) return;
      if (el.tagName === "OPTION") return add(el.textContent, el, true);
      if (/^H[34]$/.test(el.tagName) || el.tagName === "SUMMARY") group = clean(el);
      add(clean(el), el);
    });
  }
  tab = keep.tab;
  Object.assign(subTab, keep.subTab);
  designTab = keep.designTab;
  searchIndex = out;
  return out;
}
function searchSettings(q) {
  let n = norm(q);
  if (!n) return [];
  let terms = [n, ...(SEARCH_SYNONYMS[n] || []).map(norm)];
  for (let [k, v] of Object.entries(SEARCH_SYNONYMS)) if (k.length >= 2 && n.length >= 2 && k.startsWith(n)) terms.push(...v.map(norm));
  let list = (searchIndex || buildSearchIndex())
    .map((e) => {
      let tn = norm(e.text),
        an = norm(e.alt),
        score = 0;
      for (let [i, term] of terms.entries()) {
        if (!term) continue;
        let hit = tn === term || an === term ? 100 : tn.startsWith(term) ? 70 : tn.includes(term) ? 50 : norm(e.group).includes(term) ? 15 : 0;
        if (hit) score = Math.max(score, hit - (i ? 10 : 0));
      }
      if (e.sel === "h2" || e.sel === "h3" || e.sel === "summary") score += score ? 5 : 0;
      if (e.low && score) score -= 25; // 고르는 칸 안의 선택지는 설정 이름보다 뒤에
      return [score, e];
    })
    .filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0]);
  let shown = new Set();
  return list
    .map(([, e]) => e)
    .filter((e) => {
      let key = e.t + (e.k || "") + norm(e.text);
      if (shown.has(key)) return false;
      shown.add(key);
      return true;
    })
    .slice(0, 8);
}
let searchHits = [],
  searchPick = 0;
function showSearch(q) {
  let box = $("searchResults"),
    input = $("settingSearch");
  searchHits = searchSettings(q);
  searchPick = 0;
  if (!q.trim()) {
    // 빈 칸: 최근 바꾼 설정을 먼저 보여준다
    let idx = searchIndex || buildSearchIndex();
    searchHits = recentSettings()
      .map((k) => idx.find((e) => e.key === k && !e.low))
      .filter(Boolean)
      .slice(0, 5);
    if (!searchHits.length || document.activeElement !== input) {
      box.hidden = true;
      input.setAttribute("aria-expanded", "false");
      return;
    }
    let val = (k) => {
      let v = k === "font" ? state.style.font : state.style[k];
      if (typeof v === "boolean") return v ? "ON" : "OFF";
      return String(v ?? "").split(",")[0].replace(/["']/g, "").slice(0, 16);
    };
    box.innerHTML =
      `<p class="search-sec">${T("최근 바꾼 설정")}</p>` +
      searchHits
        .map(
          (e, i) =>
            `<button type="button" role="option" data-hit="${i}" class="${i === searchPick ? "active" : ""}" aria-selected="${i === searchPick}"><b>${esc(e.text)}</b><small>${esc(placeName(e.t, e.k) + (e.group && e.group !== e.text ? " › " + e.group : ""))}</small><span class="search-val">${esc(val(e.key))}</span></button>`,
        )
        .join("");
    box.hidden = false;
    input.setAttribute("aria-expanded", "true");
    return;
  }
  box.innerHTML = searchHits.length
    ? searchHits
        .map(
          (e, i) =>
            `<button type="button" role="option" data-hit="${i}" class="${i === searchPick ? "active" : ""}" aria-selected="${i === searchPick}"><b>${esc(e.text)}</b><small>${esc(placeName(e.t, e.k) + (e.group && e.group !== e.text ? " › " + e.group : ""))}</small></button>`,
        )
        .join("")
    : T`<p class="hint">‘${esc(q.trim())}’에 맞는 설정이 없어요. 다른 이름으로 찾아보세요.</p>`;
  box.hidden = false;
  input.setAttribute("aria-expanded", "true");
}
function goToSetting(e) {
  if (!e) return;
  if (e.k && e.t === "design") designTab = e.k;
  else if (e.k) subTab[e.t] = e.k;
  choose(e.t);
  $("searchResults").hidden = true;
  $("settingSearch").setAttribute("aria-expanded", "false");
  // 고급 설정 안에 있으면 펼쳐서 보여준다
  let want = norm(e.text),
    found = [...$("controls").querySelectorAll(e.low ? ".field select option" : "h3,h4,summary,label,legend,button,.toggle-chip span")].find((el) => {
      let c = el.cloneNode(true);
      c.querySelectorAll(".help,.old-name,.group-sum,.group-caret,.group-dot,.row-reset,input,select,textarea,.sm-demo").forEach((x) => x.remove());
      c.querySelectorAll("*").forEach((x) => x.append(" "));
      return norm(c.textContent) === want;
    });
  if (e.sel === "h2") found = $("panelTitle"); // 탭 이름으로 찾은 경우
  if (!found) return;
  let target = found.closest(".field,.toggle-chip,.divider-row,button,h3,h4,summary") || found;
  revealSetting(found);
  flashSetting(target);
}
$("settingSearch").addEventListener("input", (e) => showSearch(e.target.value));
$("settingSearch").addEventListener("focus", (e) => {
  searchIndex = null; // 인물·구분선이 바뀌었을 수 있으니 새로 모은다
  showSearch(e.target.value);
});
$("settingSearch").addEventListener("keydown", (e) => {
  let box = $("searchResults");
  if (e.key === "Escape") {
    e.target.value = "";
    showSearch("");
  } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && searchHits.length) {
    e.preventDefault();
    searchPick = (searchPick + (e.key === "ArrowDown" ? 1 : -1) + searchHits.length) % searchHits.length;
    box.querySelectorAll("[data-hit]").forEach((b, i) => {
      b.classList.toggle("active", i === searchPick);
      b.setAttribute("aria-selected", i === searchPick);
    });
  } else if (e.key === "Enter" && !e.isComposing && searchHits.length) {
    e.preventDefault();
    goToSetting(searchHits[searchPick]);
  }
});
$("searchResults").addEventListener("click", (e) => {
  let b = e.target.closest("[data-hit]");
  if (b) goToSetting(searchHits[+b.dataset.hit]);
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".setting-search")) $("searchResults").hidden = true;
});

/* 도움말: 처음 쓰는 사람을 위한 짧은 사용법 */
function helpDialogHTML() {
  return (
    T('<h2>사용법</h2>') +
    '<ol class="guide-steps">' +
    T("<li><b>원문 넣기</b> — 왼쪽(휴대폰은 ‘원문’ 탭)에 글을 붙여 넣어요. 빈 줄 하나가 문단 하나예요. 대사를 <code>민호 | “그냥.”</code>처럼 쓰면 인물과 이어져요.</li>") +
    T("<li><b>모양 고르기</b> — 테마로 색을 한 번에 바꾸고, 글자·문단·대사 탭에서 다듬어요. 어디 있는지 모르겠으면 설정 칸 맨 위 <b>설정 찾기</b>에 이름을 쳐 보세요(예: 행간, 형광펜).</li>") +
    T("<li><b>일부분만 꾸미기</b> — 미리보기에서 글을 끌어 고르면 굵게·기울임·형광펜·방점·블러 막대가 떠요.</li>") +
    T("<li><b>문단 옮기기·나누기</b> — 미리보기에서 문단을 누르면 막대가 떠요. ⠿를 끌거나 ↑↓로 옮기고, ‘새 장’으로 다음 이미지로 넘겨요. 휴대폰은 길게 누른 뒤 움직여요.</li>") +
    T("<li><b>사진 넣기</b> — 삽입 › 사진에서 넣고, 미리보기에서 끌어 자리를 옮겨요. 문단 한가운데에 놓으면 글이 사진 옆으로 흘러요.</li>") +
    T("<li><b>원문으로 바로 가기</b> — 미리보기에서 글자를 더블클릭하면 원문 칸의 그 자리로 가서 그 낱말을 골라 줘요.</li>") +
    T("<li><b>저장</b> — 오른쪽 위 <b>저장 ↓</b>. 미리보기와 똑같은 이미지로 저장돼요.</li>") +
    T("<li><b>작업 보관과 백업</b> — 작업은 <b>보관함</b>에 자동으로 쌓이지만, 모두 <b>이 기기·이 브라우저에만</b> 있어요. 브라우저 기록(사이트 데이터)을 지우거나 다른 기기·브라우저로 옮기면 사라지니, 가끔 <b>보관함 → 백업 파일 만들기</b>로 파일을 받아 두세요. 그 파일로 언제든 되살릴 수 있어요.</li>") +
    "</ol>" +
    T('<h3 class="guide-sub">탭 한눈에 보기</h3><dl class="guide-tabs">') +
    tabs.map(([k, n, i]) => `<dt>${i} ${n}</dt><dd>${TAB_SUMMARY[k] || ""}</dd>`).join("") +
    "</dl>" +
    T('<p class="hint">되돌리기 ↶ · 다시 ↷ (키보드 Ctrl/⌘+Z, Ctrl/⌘+Shift+Z) · ⟲ 설정 전체 초기화 · ◐ 어두운 화면<br>모든 작업은 이 브라우저에만 자동 저장되고, 글과 사진을 서버로 보내지 않아요.</p>') +
    T('<div class="modalrow"><button id="helpClose" class="primary">닫기</button></div>')
  );
}
function openHelp() {
  let d = $("helpDialog");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "helpDialog";
    d.className = "help-dialog";
    document.body.append(d);
    d.addEventListener("click", (e) => {
      if (e.target.id === "helpClose" || e.target === d) d.close();
    });
    d.addEventListener("close", () => {
      try {
        localStorage.setItem("excerpt-guide-v1", "seen");
      } catch (e) {}
    });
  }
  d.innerHTML = helpDialogHTML();
  if (!d.open) d.showModal();
}
$("helpBtn").onclick = openHelp;
$("emptyHelp").onclick = openHelp;

/* 빈 화면 안내: 원문이 없을 때 미리보기 자리에 다음 할 일을 보여준다 */
function updateEmptyState() {
  let el = $("emptyState");
  if (!el) return;
  let empty = !state.text.trim() && !(state.photos || []).length && !(state.htmlBlocks || []).length;
  el.hidden = !empty;
  $("previewarea").classList.toggle("is-empty", empty);
}
$("emptySample").onclick = () => {
  $("text").value = sample;
  $("text").oninput();
};
$("emptySource").onclick = () => {
  if (innerWidth <= 760) choose("source");
  else $("text").focus();
};

/* 키보드 되돌리기: 입력 칸 밖에서 Ctrl/⌘+Z, Ctrl/⌘+Shift+Z(또는 Ctrl+Y) */
document.addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.target.closest("input,textarea,select,[contenteditable]")) return;
  let k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) $("undo").click();
  else if ((k === "z" && e.shiftKey) || k === "y") $("redo").click();
  else return;
  e.preventDefault();
});

updatePanelHint();
updateEmptyState();
try {
  // 처음 온 사람(저장된 작업이 없는 경우)에게만 한 번 사용법을 띄운다
  if (!localStorage.getItem("excerpt-guide-v1")) {
    if (!state.text.trim()) setTimeout(openHelp, 400);
    else localStorage.setItem("excerpt-guide-v1", "seen");
  }
} catch (e) {}
