/* ───────── 발췌 보관함 · 백업 ─────────
   지금 작업은 늘 보관함의 문서 하나로 자동 보관된다(글이나 사진이 생기는 순간부터).
   다른 문서를 열거나 새로 시작해도 하던 작업은 보관함에 남는다. 모두 이 브라우저(IndexedDB)에만 있고 서버로 보내지 않는다. */
let currentDocId = null;
try {
  currentDocId = localStorage.getItem("excerpt-current-doc") || null;
} catch (e) {}
function setCurrentDoc(id) {
  currentDocId = id;
  try {
    if (id) localStorage.setItem("excerpt-current-doc", id);
    else localStorage.removeItem("excerpt-current-doc");
  } catch (e) {}
}
function docSnapshot() {
  let s = clone(state);
  delete s.dark; // 어두운 화면은 문서가 아니라 화면 설정
  return s;
}
function hasContent(st) {
  return !!(String(st.text || "").trim() || (st.photos || []).length || (st.htmlBlocks || []).length);
}
function autoName(st) {
  let line = String(st.text || "")
    .split("\n")
    .map((x) => x.replace(/^\s*[^|\n]{1,50}\|\s*/, "").replace(/[“”"「」『』]/g, "").trim())
    .find(Boolean);
  return line ? (line.length > 24 ? line.slice(0, 24) + "…" : line) : T("사진 발췌");
}
async function archiveGet(id) {
  let db = await archiveDB;
  if (!db || !id) return null;
  return idbReq(db.transaction("docs").objectStore("docs").get(id));
}
async function archivePut(doc) {
  let db = await archiveDB;
  if (!db) throw Error(T("보관함을 열 수 없어요"));
  await idbReq(db.transaction("docs", "readwrite").objectStore("docs").put(doc));
}
async function archiveDelete(id) {
  let db = await archiveDB;
  if (db) await idbReq(db.transaction("docs", "readwrite").objectStore("docs").delete(id));
}
// 지금 작업을 보관함 문서에 써 둔다. 내용이 없으면 문서를 만들지 않는다
let lastArchived = "";
async function saveCurrentDoc() {
  let snap = docSnapshot(),
    json = JSON.stringify(snap);
  if (!hasContent(snap) || json === lastArchived) return currentDocId;
  let old = await archiveGet(currentDocId).catch(() => null),
    now = Date.now();
  let doc = old || { id: "doc" + now.toString(36) + Math.random().toString(36).slice(2, 6), created: now, named: false };
  doc.state = snap;
  doc.updated = now;
  if (!doc.named) doc.name = autoName(snap);
  await archivePut(doc);
  lastArchived = json;
  if (currentDocId !== doc.id) setCurrentDoc(doc.id);
  return doc.id;
}
let archiveTimer;
function archiveAutosave() {
  clearTimeout(archiveTimer);
  archiveTimer = setTimeout(() => saveCurrentDoc().catch(() => {}), 1200);
}
async function flushArchive() {
  clearTimeout(archiveTimer);
  try {
    await saveCurrentDoc();
  } catch (e) {}
}
function loadDocState(st) {
  let base = { text: "", assign: {}, paraAssign: {}, marks: [], masks: [], pageBreaks: [], photos: [], dividers: [], htmlBlocks: [] };
  let next = { ...base, ...clone(st), style: { ...defaults, ...clone(st.style || {}) }, dark: state.dark };
  if (typeof next.text !== "string") next.text = "";
  selection = null;
  activeHighlight = null;
  activePara = -1;
  selectedPhoto = selectedDivider = selectedHtml = null;
  currentPage = 0;
  // 문서를 바꾸면 되돌리기 기록은 새로 시작 (하던 작업은 이미 보관함에 있음)
  history = [];
  future = [];
  restore(JSON.stringify(next));
  lastArchived = JSON.stringify(docSnapshot());
}
async function openDoc(id) {
  await flushArchive();
  let doc = await archiveGet(id);
  if (!doc) return notice(T("보관함에서 이 발췌를 찾지 못했어요."));
  setCurrentDoc(doc.id);
  loadDocState(doc.state);
  notice(T`‘${doc.name}’을(를) 열었어요. 하던 작업은 보관함에 그대로 있어요.`);
}
async function newDoc() {
  await flushArchive();
  setCurrentDoc(null);
  // 새 발췌는 지금 글자·디자인 설정을 그대로 이어받고 내용만 비운다
  loadDocState({ text: "", style: clone(state.style) });
  notice(T("새 발췌를 시작했어요. 하던 작업은 보관함에 있어요."));
}

/* 보관함 창 */
function fmtDate(t) {
  let d = new Date(t),
    today = new Date();
  let hm = d.toLocaleTimeString(uiLocale, { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === today.toDateString() ? T("오늘 ") + hm : d.toLocaleDateString(uiLocale, { month: "long", day: "numeric" }) + " " + hm;
}
function fmtBytes(n) {
  return n > 1048576 ? (n / 1048576).toFixed(1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB";
}
async function renderArchive() {
  let d = $("archiveDialog");
  if (!d) return;
  await flushArchive();
  let docs = ((await archiveAll().catch(() => null)) || []).sort((a, b) => b.updated - a.updated);
  let rows = docs.length
    ? docs
        .map((doc) => {
          let st = doc.state || {},
            cur = doc.id === currentDocId,
            first = String(st.text || "").replace(/\s+/g, " ").trim().slice(0, 60),
            pics = (st.photos || []).length;
          return T`<li class="archive-item${cur ? " current" : ""}" data-doc="${esc(doc.id)}"><div class="archive-main"><b>${esc(doc.name || T("이름 없음"))}</b>${cur ? T('<span class="archive-tag">지금 작업 중</span>') : ""}<small>${fmtDate(doc.updated)} · ${(st.text || "").length.toLocaleString()}자${pics ? T` · 사진 ${pics}` : ""}</small>${first ? `<span class="archive-preview">${esc(first)}</span>` : ""}</div><div class="archive-actions"><button data-arc="open" ${cur ? "disabled" : ""}>${cur ? T("열려 있음") : T("열기")}</button><button data-arc="rename">이름</button><button data-arc="copy">복제</button><button data-arc="delete" ${cur ? T('disabled title="지금 작업 중인 발췌는 다른 발췌를 열거나 새로 시작한 뒤 지울 수 있어요"') : ""}>삭제</button></div></li>`;
        })
        .join("")
    : T('<li class="archive-empty">아직 보관된 발췌가 없어요. 글을 넣으면 자동으로 여기에 보관돼요.</li>');
  let est = "",
    kept = false;
  try {
    let e = await navigator.storage?.estimate?.();
    if (e?.usage) est = T`사용 중 ${fmtBytes(e.usage)}`;
    kept = await navigator.storage?.persisted?.();
  } catch (e) {}
  d.innerHTML =
    T('<h2>발췌 보관함</h2><p class="hint" style="margin-top:-6px">작업은 자동으로 여기에 보관돼요. 다른 발췌를 열거나 새로 시작해도 하던 작업은 남아 있어요.</p>') +
    T('<div class="modalrow"><button id="arcNew" class="primary">＋ 새 발췌</button></div>') +
    `<ul class="archive-list">${rows}</ul>` +
    T('<h3 class="guide-sub">백업</h3><p class="archive-warn"><b>보관함은 이 기기·이 브라우저에만 있어요.</b> 브라우저 기록(사이트 데이터)을 지우거나, 다른 기기·브라우저에서 열면 보이지 않아요. 가끔 백업 파일을 만들어 두면 언제든 <b>백업 가져오기</b>로 되살릴 수 있어요.</p><p class="hint">백업 파일에는 보관함 전체, 프리셋, 사진, 내 폰트가 들어가요.') +
    (lastBackupText() ? " " + lastBackupText() : "") +
    "</p>" +
    T('<div class="modalrow"><button id="arcBackup">백업 파일 만들기 ↓</button><button id="arcImport">백업 가져오기</button><input id="arcImportFile" type="file" accept=".json,application/json" hidden></div>') +
    `<p class="hint archive-storage">${est ? est + " · " : ""}${kept ? T("오래 보관 켜짐 (브라우저가 공간이 부족해도 지우지 않아요)") : T("브라우저가 공간이 부족하면 지울 수 있는 상태예요. 백업을 권해요.")}</p>` +
    T('<div class="modalrow"><button id="arcClose">닫기</button></div>');
}
async function openArchive() {
  let d = $("archiveDialog");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "archiveDialog";
    d.className = "archive-dialog";
    document.body.append(d);
    d.addEventListener("click", onArchiveClick);
    d.addEventListener("change", onArchiveImport);
  }
  await renderArchive();
  if (!d.open) d.showModal();
}
async function onArchiveClick(e) {
  let d = $("archiveDialog"),
    b = e.target.closest("button");
  if (e.target === d || e.target.id === "arcClose") return d.close();
  if (!b) return;
  if (b.id === "arcNew") {
    await newDoc();
    return d.close();
  }
  if (b.id === "arcBackup") return makeBackup(b);
  if (b.id === "arcImport") return $("arcImportFile").click();
  let item = b.closest("[data-doc]");
  if (!item) return;
  let id = item.dataset.doc,
    act = b.dataset.arc;
  if (act === "open") {
    await openDoc(id);
    return d.close();
  }
  let doc = await archiveGet(id);
  if (!doc) return renderArchive();
  if (act === "rename") {
    let name = prompt(T("발췌 이름"), doc.name || "");
    if (name == null) return;
    name = name.trim().slice(0, 60);
    doc.named = !!name;
    doc.name = name || autoName(doc.state || {});
    await archivePut(doc);
  } else if (act === "copy") {
    let now = Date.now();
    await archivePut({ ...doc, id: "doc" + now.toString(36) + Math.random().toString(36).slice(2, 6), name: (doc.name || "") + T(" 사본"), named: true, created: now, updated: now });
  } else if (act === "delete") {
    if (id === currentDocId) return;
    if (!confirm(T`‘${doc.name}’을(를) 보관함에서 지울까요? 되돌릴 수 없어요.`)) return;
    await archiveDelete(id);
  }
  renderArchive();
}

/* 백업 파일: 보관함 + 지금 작업 + 프리셋 + 사진 + 내 폰트를 JSON 하나로 */
function bufToB64(buf) {
  let bytes = new Uint8Array(buf),
    out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(out);
}
function b64ToBuf(b64) {
  let bin = atob(b64),
    bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
async function makeBackup(btn) {
  let label = btn?.textContent;
  if (btn) {
    btn.disabled = true;
    btn.textContent = T("만드는 중…");
  }
  try {
    await flushArchive();
    let docs = (await archiveAll()) || [],
      refs = mediaRefs(docs),
      media = [];
    for (let ref of refs) {
      let id = String(ref).startsWith("idb:") ? ref.slice(4) : null,
        blob = id && mediaBlobs.get(id);
      if (blob) media.push({ id, type: blob.type, data: bufToB64(await blob.arrayBuffer()) });
    }
    let fonts = [],
      fdb = await fontDB;
    if (fdb)
      for (let f of await idbReq(fdb.transaction("fonts").objectStore("fonts").getAll()))
        if (f.data) fonts.push({ id: f.id, name: f.name, data: bufToB64(f.data) });
    let backup = { kind: "cha-excerpt-backup", v: 1, exported: new Date().toISOString(), currentDocId, workspace: docSnapshot(), presets, docs, media, fonts };
    let blob = new Blob([JSON.stringify(backup)], { type: "application/json" }),
      a = document.createElement("a"),
      day = new Date(),
      p2 = (n) => String(n).padStart(2, "0");
    a.href = URL.createObjectURL(blob);
    a.download = `excerpt-backup-${day.getFullYear()}${p2(day.getMonth() + 1)}${p2(day.getDate())}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    notice(T`백업 파일을 만들었어요. 발췌 ${docs.length}개, 사진 ${media.length}장${fonts.length ? T`, 내 폰트 ${fonts.length}개` : ""}.`);
    try {
      localStorage.setItem("excerpt-last-backup", String(Date.now()));
    } catch (e) {}
  } catch (e) {
    notice(T("백업 파일을 만들지 못했어요. ") + (e.message || ""));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = label;
    }
  }
}
async function onArchiveImport(e) {
  if (e.target.id !== "arcImportFile") return;
  let file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    await importBackup(JSON.parse(await file.text()));
  } catch (err) {
    notice(T("백업 파일을 읽지 못했어요. cha EXCERPT에서 만든 백업 파일인지 확인해 주세요."));
  }
  renderArchive();
}
async function importBackup(b) {
  if (!b || b.kind !== "cha-excerpt-backup" || !Array.isArray(b.docs)) throw Error("bad backup");
  await flushArchive();
  // 사진
  let mdb = await mediaDB,
    nMedia = 0;
  for (let m of Array.isArray(b.media) ? b.media : []) {
    if (!m?.id || typeof m.data !== "string" || !/^[\w-]+$/.test(m.id) || mediaBlobs.has(m.id)) continue;
    let blob = new Blob([b64ToBuf(m.data)], { type: /^image\/[\w.+-]+$/.test(m.type || "") ? m.type : "image/png" });
    if (mdb) await idbReq(mdb.transaction("media", "readwrite").objectStore("media").put({ id: m.id, blob }));
    mediaBlobs.set(m.id, blob);
    mediaURLs.set(m.id, URL.createObjectURL(blob));
    nMedia++;
  }
  // 내 폰트
  let fdb = await fontDB;
  for (let f of Array.isArray(b.fonts) ? b.fonts : []) {
    if (!f?.id || typeof f.data !== "string" || customFonts.some(([id]) => id === f.id)) continue;
    let rec = { id: String(f.id).replace(/[^\w-]/g, ""), name: String(f.name || T("폰트")).slice(0, 80), data: b64ToBuf(f.data) };
    try {
      await loadCustom(rec);
      if (fdb) await idbReq(fdb.transaction("fonts", "readwrite").objectStore("fonts").put(rec));
    } catch (err) {}
  }
  // 보관함 문서: 같은 문서가 이미 있으면 더 최근 것을 남긴다
  let nDocs = 0;
  let valid = (d) => d && typeof d.id === "string" && /^[\w-]+$/.test(d.id) && d.state && typeof d.state === "object";
  let docs = b.docs.filter(valid);
  if (b.workspace && hasContent(b.workspace) && !docs.some((d) => d.id === b.currentDocId)) {
    let now = Date.now();
    docs.push({ id: "doc" + now.toString(36) + "imp", name: T("백업의 작업 화면"), named: true, created: now, updated: now, state: b.workspace });
  }
  for (let d of docs) {
    let old = await archiveGet(d.id).catch(() => null);
    if (old && (old.updated || 0) >= (d.updated || 0)) continue;
    // 자기 백업 파일이므로 설정은 그대로 살린다 (HTML 블록은 그릴 때 늘 걸러짐)
    let st = { ...d.state, style: { ...defaults, ...(d.state.style && typeof d.state.style === "object" ? d.state.style : {}) } };
    await archivePut({ id: d.id, name: String(d.name || autoName(st)).slice(0, 60), named: !!d.named, created: +d.created || Date.now(), updated: +d.updated || Date.now(), state: st });
    nDocs++;
  }
  // 프리셋: 이름과 내용이 같은 것은 건너뛴다
  let nPresets = 0;
  for (let p of Array.isArray(b.presets) ? b.presets : []) {
    if (!p?.name || !p.style || typeof p.style !== "object") continue;
    let same = presets.some((x) => x.name === p.name && JSON.stringify(x.style) === JSON.stringify(p.style));
    if (!same) {
      presets.push({ ...p, name: String(p.name).slice(0, 60) });
      nPresets++;
    }
  }
  if (nPresets) persist();
  render();
  panel();
  notice(T`백업에서 발췌 ${nDocs}개${nMedia ? T`, 사진 ${nMedia}장` : ""}${nPresets ? T`, 프리셋 ${nPresets}개` : ""}를 가져왔어요.`);
  return { nDocs, nMedia, nPresets };
}

$("archiveBtn").onclick = openArchive;
function lastBackupText() {
  let t = 0;
  try {
    t = +localStorage.getItem("excerpt-last-backup") || 0;
  } catch (e) {}
  return t ? T`마지막 백업: ${fmtDate(t)}.` : T("아직 백업한 적이 없어요.");
}
// 보관함에 발췌가 있는데 2주 넘게 백업하지 않았으면, 한 번(이 창을 연 동안) 고양이가 알려 준다
setTimeout(async () => {
  try {
    if (!localStorage.getItem("excerpt-guide-v1")) return; // 처음 온 사람은 사용법부터
    let docs = (await archiveAll()) || [],
      last = +localStorage.getItem("excerpt-last-backup") || 0,
      days = last ? Math.floor((Date.now() - last) / 864e5) : null;
    if (docs.length < 1 || (days !== null && days < 14)) return;
    if (+sessionStorage.getItem("excerpt-backup-nudge") === 1) return;
    sessionStorage.setItem("excerpt-backup-nudge", "1");
    notice(days === null ? T("작업은 이 브라우저에만 있어요. 보관함에서 백업 파일을 한 번 만들어 두세요.") : T`마지막 백업 후 ${days}일 지났어요. 보관함에서 백업 파일을 만들어 두세요.`);
  } catch (e) {}
}, 4000);
// 같은 브라우저의 다른 탭에서 편집기를 열어 고치면 서로 덮어쓸 수 있어 알려 준다
window.addEventListener("storage", (e) => {
  if (e.key !== "excerpt-workspace-v1" || storageWarned) return;
  storageWarned = true;
  notice(T("다른 탭에서도 편집기가 열려 있어요. 두 탭에서 함께 고치면 나중에 저장한 쪽이 남아요. 한 탭만 쓰는 걸 권해요."));
});
let storageWarned = false;
// 브라우저가 저장 공간이 부족할 때 이 사이트 데이터를 지우지 않도록 요청 (지원하는 브라우저에서만, 묻는 창 없음)
try {
  navigator.storage?.persist?.().catch(() => {});
} catch (e) {}
// 처음 열 때 지금 작업을 보관함에 넣어 둔다 (예전 버전에서 쓰던 작업도 여기서 보관함으로 들어감)
archiveAutosave();
