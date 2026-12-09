/* cha EXCERPT EDITOR — 이미지 내보내기·시작
   (일반 스크립트로 순서대로 불러옴: 앞 파일의 함수·변수를 뒤 파일에서 그대로 씀) */
/* ───────── 이미지 내보내기: 미리보기 조판을 그대로 이미지로 변환 ─────────
   1) buildPage()로 실제 크기 페이지를 화면 밖에 조판
   2) 쓰인 글꼴만 골라 data URL로 포함
   3) SVG foreignObject로 감싸 Canvas에 그림 → PNG/JPG
   원문·사진은 어떤 서버에도 보내지 않는다 (글꼴 파일만 원래 글꼴 주소에서 다시 읽음). */
const exportCache = { css: new Map(), data: new Map() };
function exportHost() {
  let h = document.getElementById("exportHost");
  if (!h) {
    h = document.createElement("div");
    h.id = "exportHost";
    h.setAttribute("aria-hidden", "true");
    h.style.cssText = "position:fixed;left:-100000px;top:0;pointer-events:none;contain:layout style";
    document.body.append(h);
  }
  return h;
}
function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
function urlToDataURL(url) {
  if (url.startsWith("data:")) return Promise.resolve(url);
  if (!exportCache.data.has(url))
    exportCache.data.set(
      url,
      fetch(url)
        .then((r) => {
          if (!r.ok) throw Error(r.status);
          return r.blob();
        })
        .then(blobToDataURL)
        .catch((e) => {
          exportCache.data.delete(url);
          throw e;
        }),
    );
  return exportCache.data.get(url);
}
function familyList(v) {
  return [...String(v).matchAll(/\s*(?:"([^"]*)"|'([^']*)'|([^,]+))\s*(?:,|$)/g)]
    .map((m) => (m[1] ?? m[2] ?? m[3] ?? "").trim())
    .filter(Boolean)
    .map(normFamily);
}
function normFamily(f) {
  return String(f)
    .trim()
    .replace(/^["']|["']$/g, "")
    .toLowerCase();
}
function normWeight(w) {
  w = String(w || "normal").trim();
  return w === "normal" ? "400" : w === "bold" ? "700" : w;
}
function parseRange(r) {
  let out = [];
  for (let t of String(r || "U+0-10FFFF").split(",")) {
    t = t.trim().replace(/^u\+/i, "");
    if (!t) continue;
    if (t.includes("?")) out.push([parseInt(t.replace(/\?/g, "0"), 16), parseInt(t.replace(/\?/g, "F"), 16)]);
    else {
      let [a, b] = t.split("-");
      out.push([parseInt(a, 16), parseInt(b ?? a, 16)]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]);
}
function faceKey(family, weight, style, range) {
  return [normFamily(family), normWeight(weight), String(style || "normal").trim(), parseRange(range).join(";")].join("|");
}
async function fetchCSS(url, depth = 0) {
  if (!exportCache.css.has(url))
    exportCache.css.set(
      url,
      (async () => {
        let r = await fetch(url);
        if (!r.ok) throw Error(r.status);
        let text = await r.text(),
          out = [{ text, base: r.url || url }];
        if (depth < 3)
          for (let m of text.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g)) {
            try {
              out.push(...(await fetchCSS(new URL(m[1], r.url || url).href, depth + 1)));
            } catch (e) {}
          }
        return out;
      })().catch((e) => {
        exportCache.css.delete(url);
        throw e;
      }),
    );
  return exportCache.css.get(url);
}
async function fontFaceRules() {
  let sources = [];
  for (let el of document.querySelectorAll("style,link[rel=stylesheet]")) {
    if (el.hasAttribute("data-ui-font")) continue; // 편집기 화면 글꼴은 이미지에 안 들어감
    if (el.tagName === "STYLE") sources.push({ text: el.textContent, base: location.href });
    else {
      try {
        sources.push(...(await fetchCSS(el.href)));
      } catch (e) {}
    }
  }
  let rules = [];
  for (let { text, base } of sources)
    for (let m of text.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      let d = {};
      for (let p of m[1].matchAll(/([a-z-]+)\s*:\s*((?:[^;"'(]|"[^"]*"|'[^']*'|\([^)]*\))+)/gi)) d[p[1].toLowerCase()] = p[2].trim();
      if (!d["font-family"] || !d.src) continue;
      let urls = [...d.src.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)\s*(?:format\(\s*['"]?([\w-]+)['"]?\s*\))?/g)].map((u) => ({
        url: u[2],
        format: u[3] || "",
      }));
      if (!urls.length) continue;
      let pick = urls.find((u) => u.format === "woff2" || /\.woff2(\?|$)/.test(u.url)) || urls[0];
      rules.push({
        family: d["font-family"].replace(/^["']|["']$/g, ""),
        weight: d["font-weight"] || "normal",
        style: d["font-style"] || "normal",
        range: d["unicode-range"] || "",
        url: pick.url.startsWith("data:") ? pick.url : new URL(pick.url, base).href,
        format: pick.format,
      });
    }
  return rules;
}
function usedFonts(root) {
  let families = new Set(),
    chars = new Set();
  for (let el of [root, ...root.querySelectorAll("*")]) for (let f of familyList(getComputedStyle(el).fontFamily)) families.add(f);
  for (let ch of root.textContent) chars.add(ch.codePointAt(0));
  return { families, chars };
}
async function fontCSSFor(root) {
  let { families, chars } = usedFonts(root),
    loaded = new Set(),
    css = [],
    failed = 0;
  for (let f of document.fonts) if (f.status === "loaded") loaded.add(faceKey(f.family, f.weight, f.style, f.unicodeRange));
  let rules = (await fontFaceRules()).filter((r) => families.has(normFamily(r.family)));
  let byFamily = new Map();
  for (let r of rules) {
    let k = normFamily(r.family);
    if (!byFamily.has(k)) byFamily.set(k, []);
    byFamily.get(k).push(r);
  }
  let picked = [];
  for (let list of byFamily.values()) {
    let hit = list.filter((r) => loaded.has(faceKey(r.family, r.weight, r.style, r.range)));
    if (!hit.length)
      hit = list.filter((r) => {
        let ranges = parseRange(r.range);
        for (let c of chars) if (ranges.some(([a, b]) => c >= a && c <= b)) return ["400", "700"].includes(normWeight(r.weight).split(" ")[0]);
        return false;
      });
    picked.push(...hit);
  }
  await Promise.all(
    picked.map(async (r) => {
      try {
        let data = await urlToDataURL(r.url);
        css.push(
          `@font-face{font-family:"${r.family}";font-weight:${r.weight};font-style:${r.style};${r.range ? "unicode-range:" + r.range + ";" : ""}src:url(${data})${r.format ? ` format("${r.format}")` : ""}}`,
        );
      } catch (e) {
        failed++;
      }
    }),
  );
  for (let [id, f] of customFontData)
    if (families.has(normFamily(id))) {
      if (!f.url) f.url = await blobToDataURL(new Blob([f.data], { type: "font/ttf" }));
      css.push(`@font-face{font-family:"${id}";src:url(${f.url})}`);
    }
  return { css: css.join("\n"), failed };
}
async function inlineImages(root) {
  await Promise.all(
    [...root.querySelectorAll("img")].map(async (im) => {
      let src = im.getAttribute("src") || "";
      if (!src || src.startsWith("data:")) return;
      try {
        im.setAttribute("src", await urlToDataURL(src));
      } catch (e) {
        im.removeAttribute("src");
      }
    }),
  );
}
function loadImage(src) {
  return new Promise((resolve, reject) => {
    let im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(Error(T("이미지로 변환하지 못했어요.")));
    im.src = src;
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function makePageImage(page, scale, format) {
  const s = state.style,
    host = exportHost(),
    root = document.createElement("article");
  buildPage(root, { page, interactive: false });
  host.replaceChildren(root);
  try {
    fitHtmlBlocks(root);
    fitVertical(root);
    root.getBoundingClientRect();
    await document.fonts?.ready;
    await Promise.all([...root.querySelectorAll("img")].map((im) => im.decode?.().catch(() => {})));
    fitHtmlBlocks(root);
    fitVertical(root);
    fitIllustration(root);
    fitAutoText(root);
    let rect = root.getBoundingClientRect(),
      w = Math.ceil(rect.width),
      h = Math.ceil(rect.height);
    if (w * scale > 8192 || h * scale > 8192 || w * h * scale * scale > 16000000)
      throw Error(T("이미지가 너무 길어요. 해상도를 낮추거나 페이지를 나눠 주세요."));
    let { css, failed } = await fontCSSFor(root);
    let copy = root.cloneNode(true);
    copy.style.margin = "0";
    await inlineImages(copy);
    let doc = document.createElement("div");
    doc.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    doc.setAttribute("lang", "ko");
    // 해상도 배율은 SVG viewBox가 아니라 CSS transform으로 적용한다.
    // (Safari는 foreignObject 안의 HTML에 viewBox 확대를 적용하지 않아 1배 크기로 왼쪽 위에만 그려짐)
    let W = Math.round(w * scale),
      H = Math.round(h * scale);
    doc.style.cssText = `width:${w}px;height:${h}px;margin:0;padding:0;transform:scale(${scale});transform-origin:0 0`;
    let style = document.createElement("style");
    style.textContent = css + "\n" + $("paper-css").textContent;
    doc.append(style, copy);
    let svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
      `<foreignObject x="0" y="0" width="${W}" height="${H}">${new XMLSerializer().serializeToString(doc)}</foreignObject></svg>`;
    let im = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    let canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    let ctx = canvas.getContext("2d");
    // Safari(아이폰의 모든 브라우저 포함)는 SVG 안의 글꼴·사진을 첫 그리기에서 빠뜨리는 경우가 있어
    // 시간을 두고 여러 번 다시 그린다.
    let webkit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Android/.test(navigator.userAgent),
      rounds = webkit ? 5 : 2;
    for (let i = 0; i < rounds; i++) {
      if (i) await sleep(webkit ? 250 : 50);
      ctx.clearRect(0, 0, W, H);
      if (format === "jpeg") {
        ctx.fillStyle = s.background;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.drawImage(im, 0, 0, W, H);
    }
    return { canvas, failed };
  } finally {
    root.remove();
  }
}
function canvasBlob(canvas, format) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error(T("이미지 생성 실패")))), "image/" + format, 0.95);
    } catch (e) {
      reject(Error(T`이 브라우저에서 이미지를 만들지 못했어요. (${e.name})`));
    }
  });
}
function fontWarning(failed) {
  if (failed) notice(T("일부 글꼴을 불러오지 못해 기기 기본 글꼴로 저장됐을 수 있어요. 인터넷 연결을 확인해 주세요."));
}
$("copyImage").onclick = async () => {
  try {
    if (!navigator.clipboard?.write || !window.ClipboardItem) throw Error(T("이 브라우저는 이미지 복사를 지원하지 않습니다."));
    let failed = 0;
    let blobPromise = (async () => {
      let r = await makePageImage(currentPage, Number($("resolution").value), "png");
      failed = r.failed;
      return canvasBlob(r.canvas, "png");
    })();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
    notice(T("이미지를 복사했어요."));
    fontWarning(failed);
  } catch (e) {
    notice(e.message || T("이미지 복사 실패"));
  }
};
$("downloadAll").onclick = async () => {
  let files = [],
    failed = 0;
  try {
    $("exportInfo").textContent = T("이미지를 만드는 중…");
    let format = $("format").value;
    for (let i = 0; i < pageRanges().length; i++) {
      let r = await makePageImage(i, Number($("resolution").value), format);
      failed += r.failed;
      let b = await canvasBlob(r.canvas, format);
      files.push(new File([b], "excerpt-" + String(i + 1).padStart(2, "0") + "." + (format === "jpeg" ? "jpg" : "png"), { type: b.type }));
    }
    // 휴대폰에서만 공유 창으로 (PC는 파일로 바로 내려받기)
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files })) {
      await navigator.share({ files });
    } else {
      let result = $("exportResult");
      result.innerHTML = "";
      for (let f of files) {
        let u = URL.createObjectURL(f),
          a = document.createElement("a");
        a.href = u;
        a.download = f.name;
        a.textContent = f.name;
        a.style.display = "block";
        result.append(a);
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 120000);
      }
    }
    $("exportInfo").textContent = T`${files.length}페이지 생성 완료`;
    notice(T`${files.length}페이지를 생성했어요.`);
    fontWarning(failed);
  } catch (e) {
    if (e.name !== "AbortError") notice(e.message);
    $("exportInfo").textContent = "";
  }
};
let objectURL;
/* 저장: 마지막으로 고른 형식·해상도를 기억해 두고, 저장 버튼 한 번으로 바로 이미지를 만든다 */
try {
  let o = JSON.parse(localStorage.getItem("excerpt-export-v1"));
  if (o?.format) $("format").value = o.format;
  if (o?.resolution) $("resolution").value = o.resolution;
} catch (e) {}
for (let id of ["format", "resolution"])
  $(id).addEventListener("change", () => {
    try {
      localStorage.setItem("excerpt-export-v1", JSON.stringify({ format: $("format").value, resolution: $("resolution").value }));
    } catch (e) {}
  });
// 저장 버튼은 창만 연다: 미리 보기 이미지를 만들어 보여 주고, 실제 저장은 창 안의 버튼을 눌러야 한다
$("export").onclick = () => {
  $("exportDialog").showModal();
  prepareExport();
};
$("closeExport").onclick = () => $("exportDialog").close();
document.querySelectorAll("dialog").forEach((d) => {
  let outside = false;
  function isOutside(e) {
    let r = d.getBoundingClientRect();
    return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  }
  d.addEventListener("pointerdown", (e) => {
    outside = isOutside(e);
  });
  d.addEventListener("click", (e) => {
    if (outside && isOutside(e)) d.close();
    outside = false;
  });
});
let prepared = null, // { key, blob, file, canvas }
  preparing = null;
const exportKey = () => [currentPage, $("format").value, $("resolution").value, lastSnapshot].join("|");
async function prepareExport() {
  let key = exportKey();
  if (prepared?.key === key) return prepared;
  if (preparing?.key === key) return preparing.promise;
  let result = $("exportResult"),
    btn = $("download");
  let promise = (async () => {
    btn.disabled = true;
    result.innerHTML = "";
    $("exportInfo").textContent = T("미리 보기 이미지를 만드는 중…");
    try {
      let format = $("format").value,
        { canvas, failed } = await makePageImage(currentPage, Number($("resolution").value), format),
        blob = await canvasBlob(canvas, format);
      if (exportKey() !== key) return null; // 그사이 설정이 바뀌면 새로 만든 쪽을 쓴다
      if (objectURL) URL.revokeObjectURL(objectURL);
      objectURL = URL.createObjectURL(blob);
      let file = new File([blob], `excerpt-${String(currentPage + 1).padStart(2, "0")}.${format === "jpeg" ? "jpg" : "png"}`, { type: blob.type });
      prepared = { key, blob, file, canvas };
      let img = document.createElement("img");
      img.src = objectURL;
      img.alt = T("저장될 이미지 미리 보기");
      img.style.cssText = "display:block;max-width:100%;max-height:220px;object-fit:contain;margin:4px auto 12px";
      result.append(img);
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
        let b = document.createElement("button");
        b.textContent = T("공유 / 사진 앱에 저장");
        b.onclick = () => navigator.share({ files: [file] }).catch(() => {});
        result.append(b);
      }
      let open = document.createElement("a");
      open.href = objectURL;
      open.target = "_blank";
      open.rel = "noopener";
      open.textContent = T("새 창에서 이미지 열기 (Safari에서 길게 눌러 저장)");
      open.style.cssText = "display:block;color:inherit;margin-top:10px;font-size:13px";
      result.append(open);
      let pages = pageRanges().length;
      $("downloadAll").hidden = pages < 2;
      $("downloadAll").textContent = T`전체 ${pages}장 저장`;
      $("exportInfo").textContent = T`${canvas.width} × ${canvas.height} px${pages > 1 ? T` · ${currentPage + 1} / ${pages}장` : ""} · 저장 준비됨`;
      fontWarning(failed);
      return prepared;
    } catch (e) {
      notice(e.message);
      $("exportInfo").textContent = "";
      return null;
    } finally {
      if (preparing?.key === key) preparing = null;
      btn.disabled = false;
    }
  })();
  preparing = { key, promise };
  return promise;
}
for (let id of ["format", "resolution"]) $(id).addEventListener("change", () => $("exportDialog").open && prepareExport());
$("download").onclick = async () => {
  let r = prepared?.key === exportKey() ? prepared : await prepareExport();
  if (!r) return;
  let a = document.createElement("a");
  a.href = objectURL;
  a.download = r.file.name;
  document.body.append(a);
  a.click();
  a.remove();
  notice(T("이미지를 저장했어요. 다운로드를 확인해 주세요."));
};
// Ensure local storage is flushed when Safari backgrounds the tab.
window.addEventListener("pagehide", persist);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) persist();
});
document.body.classList.toggle("dark", state.dark);
panel();
render();
commit();
if (location.hash.startsWith("#preset=")) {
  try {
    let p = decode(location.hash.slice(8));
    let s = validStyle(p.style);
    if ((p.v === 1 || p.v === 2) && s && confirm(T("공유 프리셋을 불러올까요? 원문은 유지됩니다."))) {
      applyStyle(s, p.v === 1);
      presets.push({ v: p.v, name: String(p.name || T("공유 프리셋")).slice(0, 80), style: clone(s) });
      persist();
      notice(T("공유 프리셋 추가됨"));
    }
  } catch (e) {
    notice(T("프리셋 링크를 읽을 수 없습니다"));
  }
}
$("startupNotice").hidden = true;
{
  let note = document.createElement("span");
  note.id = "overflowNote";
  note.hidden = true;
  note.innerHTML = T('<span class="ov-label"><i aria-hidden="true">!</i>글이 넘쳐요</span><button type="button" id="overflowSplit">다음 장으로 나누기</button>');
  document.querySelector(".page-nav").append(note);
  $("overflowSplit").onclick = runAutoSplit;
  let t = document.createElement("button");
  t.id = "previewToggle";
  t.type = "button";
  t.textContent = T("작게 보기");
  t.onclick = () => {
    let on = document.querySelector(".shell").classList.toggle("preview-collapsed");
    t.textContent = on ? T("크게 보기") : T("작게 보기");
  };
  document.querySelector(".preview .sectionhead").append(t);
  checkOverflow();
}
initFonts();
initMedia();
document.fonts?.ready.then(render);
const shellResize = document.querySelector(".shell");
let resizeWidths;
try {
  resizeWidths = JSON.parse(localStorage.getItem("excerpt-panel-widths"));
} catch (e) {}
const resizeHandles = [0, 1].map((i) => {
  let h = document.createElement("div");
  h.className = "panel-resizer";
  h.title = T("패널 너비 조절");
  shellResize.append(h);
  h.onpointerdown = (e) => {
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    let panels = [...shellResize.querySelectorAll(":scope > .column")],
      w = panels.map((p) => p.getBoundingClientRect().width),
      start = e.clientX;
    h.onpointermove = (ev) => {
      let d = Math.max(160 - w[i], Math.min(w[i + 1] - 160, ev.clientX - start)),
        n = w.slice();
      n[i] += d;
      n[i + 1] -= d;
      resizeWidths = n.map((x) => x / n.reduce((a, b) => a + b, 0));
      applyPanelWidths();
    };
    h.onpointerup = h.onpointercancel = () => {
      h.onpointermove = null;
      try {
        localStorage.setItem("excerpt-panel-widths", JSON.stringify(resizeWidths));
      } catch (e) {}
    };
  };
  return h;
});
function applyPanelWidths() {
  let foot = document.querySelector(".footer");
  if (innerWidth <= 760) {
    shellResize.style.gridTemplateColumns = foot.style.gridTemplateColumns = "";
    return;
  }
  // 원문 | 미리보기 | 설정 세 칸 (아래 막대도 같은 너비로 나눈다)
  if (resizeWidths?.length === 3)
    shellResize.style.gridTemplateColumns = foot.style.gridTemplateColumns = resizeWidths.map((x) => "minmax(0," + x + "fr)").join(" ");
  let rect = shellResize.getBoundingClientRect();
  let panels = shellResize.querySelectorAll(":scope > .column");
  resizeHandles.forEach((h, i) => (h.style.left = panels[i].getBoundingClientRect().right - rect.left + "px"));
}
new ResizeObserver(applyPanelWidths).observe(shellResize);
applyPanelWidths();
let customSelectMenu = null;
function closeCustomSelect() {
  customSelectMenu?.remove();
  customSelectMenu = null;
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (customSelectMenu && !customSelectMenu.contains(e.target)) closeCustomSelect();
    let sel = e.target.closest("select");
    if (!sel || sel.disabled || matchMedia("(pointer:coarse)").matches || sel.closest("dialog")) return;
    e.preventDefault();
    sel.focus();
    let box = sel.getBoundingClientRect(),
      menu = document.createElement("div");
    menu.className = "custom-select-menu";
    menu.setAttribute("role", "listbox");
    menu.style.width = Math.max(box.width, 110) + "px";
    menu.style.left = Math.min(box.left, innerWidth - Math.max(box.width, 110) - 8) + "px";
    let lastGroup = null;
    for (let opt of sel.options) {
      if (opt.hidden) continue;
      let g = opt.parentElement.tagName === "OPTGROUP" ? opt.parentElement : null;
      if (g && g !== lastGroup) {
        let h = document.createElement("div");
        h.className = "custom-select-group";
        h.textContent = g.label;
        menu.append(h);
      }
      lastGroup = g;
      let b = document.createElement("button");
      b.type = "button";
      b.textContent = opt.textContent;
      b.disabled = opt.disabled;
      b.setAttribute("role", "option");
      b.setAttribute("aria-selected", String(opt.selected));
      b.onclick = () => {
        sel.value = opt.value;
        closeCustomSelect();
        sel.dispatchEvent(new Event("input", { bubbles: true }));
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      };
      menu.append(b);
    }
    document.body.append(menu);
    menu.style.top = Math.max(4, box.bottom + menu.offsetHeight > innerHeight ? box.top - menu.offsetHeight : box.bottom + 2) + "px";
    customSelectMenu = menu;
  },
  true,
);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeCustomSelect();
});
window.addEventListener("resize", closeCustomSelect);
document.addEventListener(
  "scroll",
  (e) => {
    if (customSelectMenu && !customSelectMenu.contains(e.target)) closeCustomSelect();
  },
  true,
);
function syncRangeTracks() {
  document.querySelectorAll(".range input[type=range]").forEach((el) => {
    let min = Number(el.min),
      max = Number(el.max);
    el.style.setProperty("--fill", Math.max(0, Math.min(100, ((Number(el.value) - min) / (max - min)) * 100)) + "%");
  });
}
document.addEventListener("input", () => queueMicrotask(syncRangeTracks));
document.addEventListener("change", () => queueMicrotask(syncRangeTracks));
document.addEventListener("click", () => queueMicrotask(syncRangeTracks));
syncRangeTracks();
